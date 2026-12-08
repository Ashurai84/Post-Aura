import cron from "node-cron";
import { getAdminDb, FieldValue } from "./services/firebaseAdmin";
import { EncryptionService } from "./services/encryption";
import { refreshGlobalTrends } from "./services/trendEngine";
import axios from "axios";

export const startScheduler = () => {
  // Refresh global trending topics every 6 hours (guaranteed multiple updates per 24h)
  cron.schedule("0 */6 * * *", async () => {
    try {
      console.log("[Scheduler] Running scheduled global trends refresh...");
      await refreshGlobalTrends(true);
    } catch (error) {
      console.error("[Scheduler] Failed to refresh global trends:", error);
    }
  });

  // Check every minute for scheduled posts that are due
  cron.schedule("* * * * *", async () => {
    try {
      const db = getAdminDb();
      const now = new Date();
      
      const snapshot = await db.collection("posts")
        .where("status", "==", "scheduled")
        .where("scheduledAt", "<=", now)
        .limit(50)
        .get();

      if (snapshot.empty) return;

      console.log(`[Scheduler] Found ${snapshot.size} posts ready to publish.`);

      for (const doc of snapshot.docs) {
        const post = doc.data();
        const userId = post.userId;
        
        try {
          const integrationDoc = await db.collection("users").doc(userId).collection("integrations").doc("linkedin").get();
          
          if (!integrationDoc.exists) {
            await doc.ref.update({ status: "failed", error: "LinkedIn not connected" });
            continue;
          }

          const integrationData = integrationDoc.data()!;
          const accessToken = integrationData.accessToken;
          const tokenExpiresAt = integrationData.tokenExpiresAt;

          if (tokenExpiresAt && new Date(tokenExpiresAt).getTime() < Date.now()) {
            await doc.ref.update({ status: "failed", error: "LinkedIn token expired" });
            continue;
          }

          let decryptedToken = accessToken;
          try {
            if (accessToken && accessToken.includes(":")) {
              decryptedToken = EncryptionService.decrypt(accessToken);
            }
          } catch (e) {
            console.warn("[LinkedIn Scheduler] Token decryption failed, falling back to raw token.");
          }

          let sub = integrationData.linkedinId;
          if (!sub) {
            const profileResponse = await axios.get("https://api.linkedin.com/v2/userinfo", {
              headers: { Authorization: `Bearer ${decryptedToken}` }
            });
            sub = profileResponse.data.sub;
          }

          const fullText = Array.isArray(post.hashtags) && post.hashtags.length > 0
            ? `${post.content}\n\n${post.hashtags.join(' ')}`
            : post.content;

          const payload = {
            author: `urn:li:person:${sub}`,
            lifecycleState: "PUBLISHED",
            specificContent: {
              "com.linkedin.ugc.ShareContent": {
                shareCommentary: {
                  text: fullText
                },
                shareMediaCategory: "NONE"
              }
            },
            visibility: {
              "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC"
            }
          };

          const publishResponse = await axios.post("https://api.linkedin.com/v2/ugcPosts", payload, {
            headers: {
              "Authorization": `Bearer ${decryptedToken}`,
              "Content-Type": "application/json",
              "X-Restli-Protocol-Version": "2.0.0"
            }
          });

          const linkedinPostId = publishResponse.headers["x-restli-id"];

          await doc.ref.update({
            status: "published",
            publishedToLinkedIn: true,
            linkedinPostId,
            publishedAt: FieldValue.serverTimestamp(),
            error: FieldValue.delete() // Clear any previous errors
          });
          
          console.log(`[Scheduler] Successfully published post ${doc.id} to LinkedIn.`);
        } catch (postError: any) {
          console.error(`[Scheduler] Failed to publish post ${doc.id}:`, postError.response?.data || postError.message);
          await doc.ref.update({ status: "failed", error: postError.message || "Unknown error" });
        }
      }
    } catch (error: any) {
      const msg = error?.message || String(error);
      if (error?.code === 14 || /ENOTFOUND|ECONNREFUSED|UNAVAILABLE|ETIMEDOUT/i.test(msg)) {
        console.warn("[Scheduler] Skipping scheduled post check (network/Firestore unreachable).");
      } else {
        console.error("[Scheduler] Error running cron job:", msg);
      }
    }
  });
};
