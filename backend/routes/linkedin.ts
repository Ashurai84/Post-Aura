import express from "express";
import { verifyFirebaseToken, AuthRequest } from "../middleware/auth";
import { getAdminDb, FieldValue } from "../services/firebaseAdmin";
import { EncryptionService } from "../services/encryption";
import axios from "axios";
import crypto from "crypto";

const router = express.Router();

const OAUTH_STATE_SECRET: string = process.env.HMAC_SECRET || process.env.ENCRYPTION_KEY || process.env.LINKEDIN_CLIENT_SECRET || "";
if (!OAUTH_STATE_SECRET) {
  throw new Error("HMAC_SECRET is not set");
}

export function generateOAuthState(uid: string): string {
  const nonce = crypto.randomBytes(16).toString("hex");
  const payload = Buffer.from(JSON.stringify({ uid, timestamp: Date.now(), nonce })).toString("base64url");
  const signature = crypto.createHmac("sha256", OAUTH_STATE_SECRET).update(payload).digest("base64url");
  return `${payload}.${signature}`;
}

export function verifyOAuthState(state: string, expectedUid: string): boolean {
  if (!state || typeof state !== "string" || !state.includes(".")) return false;
  const [payload, signature] = state.split(".");
  if (!payload || !signature) return false;

  const expectedSignature = crypto.createHmac("sha256", OAUTH_STATE_SECRET).update(payload).digest("base64url");
  if (signature !== expectedSignature) return false;

  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf-8"));
    if (data.uid !== expectedUid) return false;
    // Expire state after 15 minutes
    if (Date.now() - data.timestamp > 15 * 60 * 1000) return false;
    return true;
  } catch {
    return false;
  }
}

router.get("/auth-url", verifyFirebaseToken, (req: AuthRequest, res) => {
  const clientId = process.env.LINKEDIN_CLIENT_ID;
  const redirectUri = process.env.LINKEDIN_REDIRECT_URI;

  if (!clientId || !redirectUri) {
    return res.status(500).json({ error: "LinkedIn OAuth not configured on server" });
  }

  const userId = req.user?.uid;
  if (!userId) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  // Cryptographically signed state token tied to the user's session
  const state = generateOAuthState(userId);
  const scope = "openid profile email w_member_social";

  const authUrl = `https://www.linkedin.com/oauth/v2/authorization?response_type=code&client_id=${clientId}&redirect_uri=${encodeURIComponent(
    redirectUri
  )}&state=${encodeURIComponent(state)}&scope=${encodeURIComponent(scope)}`;

  res.json({ url: authUrl, state });
});

router.get("/callback", verifyFirebaseToken, async (req: AuthRequest, res) => {
  const code = req.query.code as string;
  const state = req.query.state as string;

  if (!code) {
    return res.status(400).json({ error: "Authorization code is required" });
  }

  // Verify OAuth state token to protect against CSRF and connection hijacking
  if (!state || !verifyOAuthState(state, req.user!.uid)) {
    console.warn(`[SECURITY] Invalid or expired OAuth state token from user ${req.user?.uid}`);
    return res.status(403).json({ error: "Invalid or expired OAuth state parameter (CSRF detected)." });
  }

  const clientId = process.env.LINKEDIN_CLIENT_ID;
  const clientSecret = process.env.LINKEDIN_CLIENT_SECRET;
  const redirectUri = process.env.LINKEDIN_REDIRECT_URI;

  if (!clientId || !clientSecret || !redirectUri) {
    return res.status(500).json({ error: "LinkedIn OAuth not configured on server" });
  }

  try {
    const tokenResponse = await axios.post(
      "https://www.linkedin.com/oauth/v2/accessToken",
      new URLSearchParams({
        grant_type: "authorization_code",
        code,
        client_id: clientId!,
        client_secret: clientSecret!,
        redirect_uri: redirectUri!,
      }).toString(),
      {
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
      }
    );

    const accessToken = tokenResponse.data.access_token;

    const profileResponse = await axios.get("https://api.linkedin.com/v2/userinfo", {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    const profile = profileResponse.data;

    const db = getAdminDb();
    const integrationData = {
      linkedinId: profile.sub,
      name: profile.name,
      email: profile.email,
      profilePicture: profile.picture,
      accessToken: EncryptionService.encrypt(accessToken),
      connectedAt: new Date().toISOString(),
    };

    await db
      .collection("users")
      .doc(req.user!.uid)
      .collection("integrations")
      .doc("linkedin")
      .set(integrationData);

    // Update fast lookup flag on top-level user document
    await db
      .collection("users")
      .doc(req.user!.uid)
      .set({ hasLinkedIn: true }, { merge: true });

    res.json({ success: true, profile: integrationData });
  } catch (error: any) {
    console.error("LinkedIn callback error:", error.response?.data || error.message);
    res.status(500).json({ error: "Failed to connect LinkedIn account" });
  }
});

router.delete("/disconnect", verifyFirebaseToken, async (req: AuthRequest, res) => {
  try {
    const db = getAdminDb();
    await db
      .collection("users")
      .doc(req.user!.uid)
      .collection("integrations")
      .doc("linkedin")
      .delete();

    // Clear fast lookup flag on top-level user document
    await db
      .collection("users")
      .doc(req.user!.uid)
      .set({ hasLinkedIn: false }, { merge: true });

    res.json({ success: true, message: "LinkedIn disconnected." });
  } catch (error: any) {
    console.error("LinkedIn disconnect error:", error.message);
    res.status(500).json({ error: "Failed to disconnect LinkedIn account" });
  }
});

router.post("/publish", verifyFirebaseToken, async (req: AuthRequest, res) => {
  const userId = req.user!.uid;
  const db = getAdminDb();
  let postId: string | undefined = undefined;

  try {
    const { postContent, hashtags, postId: bodyPostId } = req.body;
    postId = bodyPostId;

    if (!postContent) {
      return res.status(400).json({ error: "postContent is required" });
    }
    const integrationDoc = await db.collection("users").doc(userId).collection("integrations").doc("linkedin").get();

    if (!integrationDoc.exists) {
      return res.status(401).json({
        code: "LINKEDIN_NOT_CONNECTED",
        message: "Please connect LinkedIn in Settings to publish."
      });
    }

    const data = integrationDoc.data()!;
    const accessToken = data.accessToken;
    const tokenExpiresAt = data.tokenExpiresAt;

    if (tokenExpiresAt && new Date(tokenExpiresAt).getTime() < Date.now()) {
      return res.status(401).json({
        code: "LINKEDIN_TOKEN_EXPIRED",
        message: "Please reconnect LinkedIn in Settings to publish."
      });
    }

    let decryptedToken = accessToken;
    try {
      if (accessToken && accessToken.includes(":")) {
        decryptedToken = EncryptionService.decrypt(accessToken);
      }
    } catch (e) {
      console.warn("[LinkedIn] Token decryption failed, falling back to raw token.");
    }

    let sub = data.linkedinId;
    if (!sub) {
      const profileResponse = await axios.get("https://api.linkedin.com/v2/userinfo", {
        headers: { Authorization: `Bearer ${decryptedToken}` }
      });
      sub = profileResponse.data.sub;
    }

    const fullText = Array.isArray(hashtags) && hashtags.length > 0
      ? `${postContent}\n\n${hashtags.join(' ')}`
      : postContent;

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

    if (postId) {
      const postRef = db.collection("posts").doc(postId);
      const postDoc = await postRef.get();
      if (postDoc.exists && postDoc.data()?.userId === userId) {
        await postRef.update({
          publishedToLinkedIn: true,
          linkedinPostId,
          publishedAt: FieldValue.serverTimestamp()
        });
      } else if (postDoc.exists) {
        console.warn(`[SECURITY] IDOR attempt: User ${userId} attempted to update post ${postId} belonging to user ${postDoc.data()?.userId}`);
      }
    }

    // Log analytics event for success
    try {
      await db.collection("analytics").add({
        type: "linkedin-published",
        userId,
        postId: postId || null,
        timestamp: FieldValue.serverTimestamp()
      });
    } catch (ae) {
      console.warn("Failed to write LinkedIn publish analytics:", ae);
    }

    res.status(201).json({
      success: true,
      linkedinPostId,
      message: "Published to LinkedIn!"
    });

  } catch (error: any) {
    console.error("LinkedIn publish error:", error.response?.data || error.message);
    
    // Log analytics event for failure
    try {
      await db.collection("analytics").add({
        type: "linkedin-publish-failed",
        userId,
        postId: postId || null,
        code: error.response?.status === 401 ? "LINKEDIN_TOKEN_EXPIRED" : "LINKEDIN_API_ERROR",
        error: error.response?.data?.message || error.message || "Unknown error",
        timestamp: FieldValue.serverTimestamp()
      });
    } catch (ae) {
      console.warn("Failed to write LinkedIn publish error analytics:", ae);
    }
    
    const status = error.response?.status;
    if (status === 401) {
      return res.status(401).json({
        success: false,
        code: "LINKEDIN_TOKEN_EXPIRED",
        message: "Please reconnect LinkedIn in Settings to publish."
      });
    } else if (status === 422) {
      return res.status(422).json({
        success: false,
        code: "LINKEDIN_CONTENT_ERROR",
        message: "Content rejected by LinkedIn."
      });
    } else if (status === 429) {
      return res.status(429).json({
        success: false,
        code: "LINKEDIN_RATE_LIMITED",
        message: "LinkedIn rate limit exceeded."
      });
    }

    res.status(500).json({
      success: false,
      code: "LINKEDIN_API_ERROR",
      message: "Failed to publish. Please try again."
    });
  }
});

router.post("/schedule", verifyFirebaseToken, async (req: AuthRequest, res) => {
  try {
    const { postId, scheduledAt } = req.body;

    if (!postId || !scheduledAt) {
      return res.status(400).json({ error: "postId and scheduledAt are required" });
    }

    const userId = req.user!.uid;
    const db = getAdminDb();
    const postRef = db.collection("posts").doc(postId);
    const postDoc = await postRef.get();

    if (!postDoc.exists) {
      return res.status(404).json({ error: "Post not found" });
    }

    if (postDoc.data()!.userId !== userId) {
      return res.status(403).json({ error: "Unauthorized" });
    }

    const scheduledDate = new Date(scheduledAt);
    if (scheduledDate.getTime() <= Date.now()) {
      return res.status(400).json({ error: "Scheduled time must be in the future" });
    }

    await postRef.update({
      status: "scheduled",
      scheduledAt: scheduledDate,
      updatedAt: FieldValue.serverTimestamp()
    });

    res.json({ success: true, message: "Post scheduled successfully" });
  } catch (error: any) {
    console.error("LinkedIn schedule error:", error);
    res.status(500).json({ error: "Failed to schedule post" });
  }
});

export default router;
