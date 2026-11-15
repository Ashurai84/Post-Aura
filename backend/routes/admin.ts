import express from "express";
import { verifyFirebaseToken, AuthRequest, requireAdminEmail } from "../middleware/auth";
import { getAdminDb, getAdminAuth } from "../services/firebaseAdmin";
import { Feedback } from "../models/Feedback.model";
import { ErrorLog } from "../models/ErrorLog.model";
import { Survey, SurveyResponse } from "../models/Survey.model";
import { deleteUserEverywhere } from "../services/deletion.service";
import { refreshGlobalTrends } from "../services/trendEngine";
import { getMemoryCacheSize, clearMemoryCache } from "../services/AICache";

const router = express.Router();

router.get("/health", (_req, res) => {
  res.json({ status: "ok", message: "Admin routes correctly mounted" });
});

router.use(verifyFirebaseToken, requireAdminEmail);

router.get("/stats", async (_req: AuthRequest, res) => {
  try {
    const db = getAdminDb();
    const auth = getAdminAuth();

    // 1. Get TOTAL users from Firebase Auth (authoritative)
    const authUsers = await auth.listUsers(1000);
    const totalUsers = authUsers.users.length;

    // 2. Fetch Firestore user documents in-memory
    const firestoreUsersSnap = await db.collection("users").get();
    const firestoreUsers = firestoreUsersSnap.docs.map((doc: any) => ({
      uid: doc.id,
      ...doc.data()
    }));

    // Create lookup map for user profiles
    const userMap = new Map<string, any>();
    firestoreUsers.forEach((u: any) => {
      userMap.set(u.uid, u);
    });
    authUsers.users.forEach((u) => {
      if (!userMap.has(u.uid)) {
        userMap.set(u.uid, {
          uid: u.uid,
          displayName: u.displayName || u.email?.split("@")[0] || "Unknown Creator",
          email: u.email || "",
          isPro: false,
          createdAt: new Date(u.metadata.creationTime)
        });
      }
    });

    const getUserInfo = (userId: string) => {
      const u = userMap.get(userId);
      return {
        name: u?.displayName || u?.name || "A Creator",
        email: u?.email || "unknown@email.com",
        isPro: !!u?.isPro
      };
    };

    // Calculate completed onboarding
    const completedOnboarding = firestoreUsers.filter(u => u.onboardingCompleted === true).length;

    // Get other active counts from Firestore
    const activeUsersSnap = await db.collection("users").where("postsAnalyzed", ">", 0).count().get();
    const activeUsers = activeUsersSnap.data().count;

    const proUsersSnap = await db.collection("users").where("isPro", "==", true).count().get();
    const proUsers = proUsersSnap.data().count;

    // 3. Fetch analytics events
    const analyticsSnap = await db.collection("analytics").get();

    let postGenerations = 0;
    let imageGenerations = 0;
    let intentPro = 0;
    let intentStudent = 0;
    let linkedinPublished = 0;
    let linkedinPublishFailed = 0;
    let aiGenerationFailed = 0;

    let likedCount = 0;
    let dislikedCount = 0;

    const twentyFourHoursAgo = Date.now() - 24 * 60 * 60 * 1000;
    const dauSet = new Set<string>();
    let postsGeneratedToday = 0;
    let linkedinPublishedToday = 0;
    let linkedinPublishFailedToday = 0;
    let aiGenerationFailedToday = 0;

    const rawEvents: any[] = [];

    analyticsSnap.forEach((doc: any) => {
      const data = doc.data();
      const timestampMs = data.timestamp?.toDate?.()?.getTime() || data.timestamp?.seconds * 1000 || new Date(data.timestamp).getTime() || Date.now();
      const timestamp = new Date(timestampMs);
      const user = getUserInfo(data.userId);

      let message = "";

      if (data.type === "post-generated") {
        postGenerations++;
        if (timestampMs >= twentyFourHoursAgo) {
          postsGeneratedToday++;
          if (data.userId) dauSet.add(data.userId);
        }
        message = `Generated a ${data.tone || "custom"} post on "${data.topic || "their topic"}"`;
      }
      else if (data.type === "image-generated") {
        imageGenerations++;
        if (timestampMs >= twentyFourHoursAgo && data.userId) {
          dauSet.add(data.userId);
        }
        message = `Generated a post banner image`;
      }
      else if (data.type === "linkedin-published") {
        linkedinPublished++;
        if (timestampMs >= twentyFourHoursAgo) {
          linkedinPublishedToday++;
        }
        message = `Successfully published a post to LinkedIn 🚀`;
      }
      else if (data.type === "linkedin-publish-failed") {
        linkedinPublishFailed++;
        if (timestampMs >= twentyFourHoursAgo) {
          linkedinPublishFailedToday++;
        }
        message = `LinkedIn publish failed: ${data.error || "Token expired"}`;
      }
      else if (data.type === "ai-generation-failed") {
        aiGenerationFailed++;
        if (timestampMs >= twentyFourHoursAgo) {
          aiGenerationFailedToday++;
        }
        message = `AI Generation failed: ${data.error || "Model error"}`;
      }
      else if (data.type === "post-feedback") {
        if (data.rating === "liked") likedCount++;
        if (data.rating === "disliked") dislikedCount++;
        message = `Rated a post: ${data.rating === "liked" ? "👍 Liked" : "👎 Disliked"}`;
      }
      else if (data.type === "intent") {
        if (data.plan === "pro") intentPro++;
        else if (data.plan === "student") intentStudent++;
        message = `Clicked pricing upgrade for ${data.plan?.toUpperCase() || "PRO"} plan`;
      }

      if (message) {
        rawEvents.push({
          id: doc.id,
          type: data.type,
          message,
          user,
          timestamp
        });
      }
    });

    // Add signup events to the timeline feed
    authUsers.users.forEach((u) => {
      const timestamp = new Date(u.metadata.creationTime);
      const firestoreData = userMap.get(u.uid) || {};
      rawEvents.push({
        id: `signup-${u.uid}`,
        type: "user-signup",
        message: firestoreData.onboardingCompleted ? "Signed up and completed onboarding 🎉" : "Signed up and created account",
        user: {
          name: u.displayName || u.email?.split("@")[0] || "New User",
          email: u.email || "",
          isPro: !!firestoreData.isPro
        },
        timestamp
      });
    });

    // Add MongoDB feedback to the feed
    try {
      const mongoFeedback = await Feedback.find({}).limit(20);
      mongoFeedback.forEach((f: any) => {
        rawEvents.push({
          id: f._id.toString(),
          type: "user-feedback",
          message: `Submitted app feedback (${f.type}): "${f.message.substring(0, 60)}${f.message.length > 60 ? '...' : ''}"`,
          user: {
            name: f.name || "A Creator",
            email: f.email || "",
            isPro: false
          },
          timestamp: f.submittedAt || new Date()
        });
      });
    } catch (e) {
      console.error("Failed to include MongoDB feedback in activity feed:", e);
    }

    // Add MongoDB errors to the feed
    try {
      const mongoErrors = await ErrorLog.find({}).limit(20);
      mongoErrors.forEach((err: any) => {
        rawEvents.push({
          id: err._id.toString(),
          type: "error-log",
          message: `Server Error: ${err.message?.substring(0, 60) || "Endpoint crash"}`,
          user: {
            name: "System Logs",
            email: err.route || "backend",
            isPro: false
          },
          timestamp: err.timestamp || new Date()
        });
      });
    } catch (e) {
      console.error("Failed to include MongoDB errors in activity feed:", e);
    }

    // Sort feed by timestamp descending
    const sortedFeed = rawEvents
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
      .slice(0, 30);

    // 4. Compile Founder Alerts
    const alerts: any[] = [];

    // A. LinkedIn publish errors alert
    const totalPublishesToday = linkedinPublishedToday + linkedinPublishFailedToday;
    const linkedinFailureRate = totalPublishesToday > 0 ? (linkedinPublishFailedToday / totalPublishesToday) * 100 : 0;
    if (linkedinFailureRate > 10) {
      alerts.push({
        id: "ALERT_LINKEDIN_ERRORS",
        level: "danger",
        title: "High LinkedIn Publish Failure Rate",
        message: `${linkedinFailureRate.toFixed(1)}% of LinkedIn publishes failed today (${linkedinPublishFailedToday} failed). Please check API token status.`,
        actionable: "Check integration logs or reconnect OAuth client"
      });
    } else if (linkedinPublishFailedToday > 0) {
      alerts.push({
        id: "ALERT_LINKEDIN_WARN",
        level: "warning",
        title: "LinkedIn Publish Failures Detected",
        message: `There were ${linkedinPublishFailedToday} failed publishes to LinkedIn today.`,
        actionable: "Verify creator credentials"
      });
    }

    // B. AI failures alert
    const totalAISynthesizesToday = postsGeneratedToday + aiGenerationFailedToday;
    const aiFailureRate = totalAISynthesizesToday > 0 ? (aiGenerationFailedToday / totalAISynthesizesToday) * 100 : 0;
    if (aiFailureRate > 5) {
      alerts.push({
        id: "ALERT_AI_FAILURES",
        level: "danger",
        title: "AI Generation Crash Detected",
        message: `${aiFailureRate.toFixed(1)}% of AI generations failed today (${aiGenerationFailedToday} crashes). Gemini API limits might be reached.`,
        actionable: "Check server logs for quota limits or credential issues"
      });
    }

    // C. Onboarding drop alert
    const onboardingCompletionRate = totalUsers > 0 ? (completedOnboarding / totalUsers) * 100 : 0;
    if (onboardingCompletionRate < 65) {
      alerts.push({
        id: "ALERT_ONBOARDING_DROP",
        level: "warning",
        title: "Onboarding Completion Wizard Drop",
        message: `Only ${onboardingCompletionRate.toFixed(1)}% of signed-up users completed onboarding (${completedOnboarding} of ${totalUsers}).`,
        actionable: "Optimize onboarding copy or shorten questions to reduce friction"
      });
    }

    // D. Default healthy state alert if no major alerts
    if (alerts.length === 0) {
      alerts.push({
        id: "SYSTEM_HEALTHY",
        level: "success",
        title: "🟢 System Healthy & Stable",
        message: "All services are fully operational. AI generation success is 100% and LinkedIn credentials are valid.",
        actionable: "Everything is working perfectly. Keep up the great work!"
      });
    }

    // 5. Compile AI Moat Analytics
    const topicsCount: Record<string, number> = {};
    const stylesCount: Record<string, number> = {};

    firestoreUsers.forEach((u: any) => {
      const vibes = u.vibeMix || [];
      vibes.forEach((v: string) => {
        topicsCount[v] = (topicsCount[v] || 0) + 1;
      });

      if (u.writingStyle) {
        stylesCount[u.writingStyle] = (stylesCount[u.writingStyle] || 0) + 1;
      }
    });

    const popularTopics = Object.entries(topicsCount)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    const popularStyles = Object.entries(stylesCount)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    const totalGenerations = postGenerations + aiGenerationFailed;
    const generationSuccessRate = totalGenerations > 0 ? (postGenerations / totalGenerations) * 100 : 100;

    res.json({
      totalUsers,
      activeUsers,
      proUsers,
      postGenerations,
      imageGenerations,
      intents: {
        pro: intentPro,
        student: intentStudent,
        total: intentPro + intentStudent,
      },
      conversionRate: totalUsers > 0 ? (proUsers / totalUsers) * 100 : 0,

      // Growth Intel additionals
      dau: dauSet.size,
      postsGeneratedToday,
      linkedinPublishedToday,
      linkedinPublishFailedToday,
      retentionIndex: totalUsers > 0 ? (activeUsers / totalUsers) * 100 : 0,

      // Conversion Funnel
      funnel: {
        signups: totalUsers,
        startedOnboarding: firestoreUsers.length,
        completedOnboarding,
        generatedFirstPost: firestoreUsers.filter(u => (u.voiceProfile?.postsAnalyzed > 0 || u.postsAnalyzed > 0 || u.totalPosts > 0)).length,
        connectedLinkedIn: firestoreUsers.filter(u => u.hasLinkedIn === true).length,
        publishedToLinkedIn: linkedinPublished,
        upgradedToPro: proUsers,
      },

      // AI Moat
      aiMoat: {
        popularTopics,
        popularStyles,
        feedbackRatio: {
          liked: likedCount,
          disliked: dislikedCount,
          total: likedCount + dislikedCount,
          likeRate: (likedCount + dislikedCount) > 0 ? (likedCount / (likedCount + dislikedCount)) * 100 : 100,
        },
        generationSuccessRate,
      },

      // Founder alerts & Feed
      alerts,
      activityFeed: sortedFeed
    });
  } catch (error: unknown) {
    console.error("Stats fetching failed:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/users", async (_req: AuthRequest, res) => {
  try {
    const db = getAdminDb();
    const auth = getAdminAuth();

    // ✅ Fetch from Firebase Auth (authoritative source - has ALL users)
    const authUsers = await auth.listUsers(1000); // Get up to 1000 users

    // ✅ Fetch Firestore data to enrich Auth users
    const firestoreUsersSnap = await db.collection("users").get();
    const firestoreUsersMap = new Map();

    firestoreUsersSnap.docs.forEach((doc: any) => {
      firestoreUsersMap.set(doc.id, doc.data());
    });

    // ✅ Merge Auth users with Firestore data
    const users = authUsers.users.map((authUser) => {
      const firestoreData = firestoreUsersMap.get(authUser.uid) || {};
      return {
        uid: authUser.uid,
        email: authUser.email || "",
        displayName: authUser.displayName || authUser.email?.split("@")[0] || "Unknown",
        isPro: !!firestoreData.isPro,
        planType: firestoreData.planType || "free",
        createdAt: firestoreData.createdAt || new Date(authUser.metadata.creationTime),
        postsAnalyzed: firestoreData.voiceProfile?.postsAnalyzed || 0,
        authSource: !firestoreData.email ? "auth-only" : "synced", // Debug flag
      };
    })
      .sort((a: any, b: any) => {
        const timeA = a.createdAt?.toMillis?.() || a.createdAt?.getTime?.() || 0;
        const timeB = b.createdAt?.toMillis?.() || b.createdAt?.getTime?.() || 0;
        return timeB - timeA;
      })
      .slice(0, 100);

    res.json({
      users,
      totalFromAuth: authUsers.users.length,
      totalInFirestore: firestoreUsersSnap.size,
    });
  } catch (error: unknown) {
    console.error("Users fetching failed:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/users/:userId/posts", async (req: AuthRequest, res) => {
  try {
    const { userId } = req.params;
    const db = getAdminDb();

    const postsSnap = await db
      .collection("posts")
      .where("userId", "==", userId)
      .get();

    const posts = postsSnap.docs.map((doc: any) => {
      const data = doc.data();
      return {
        id: doc.id,
        topic: data.topic || "",
        audience: data.audience || "",
        tone: data.tone || "",
        content: data.content || "",
        createdAt: data.createdAt,
        updatedAt: data.updatedAt,
        copiedAt: data.copiedAt || null,
        performance: data.performance || null,
      };
    }).sort((a: any, b: any) => {
      const timeA = a.createdAt?.toMillis?.() || a.createdAt?._seconds || 0;
      const timeB = b.createdAt?.toMillis?.() || b.createdAt?._seconds || 0;
      return timeB - timeA;
    });

    res.json({ userId, postCount: posts.length, posts });
  } catch (error: unknown) {
    console.error("User posts fetching failed:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/user-data", async (_req: AuthRequest, res) => {
  try {
    const db = getAdminDb();
    const auth = getAdminAuth();

    // ✅ Use Firebase Auth as the authoritative source (has ALL users)
    const authResult = await auth.listUsers(1000);
    const totalUserCount = authResult.users.length;

    // Fetch Firestore user docs to enrich Auth users
    const usersSnap = await db.collection("users").get();
    const firestoreMap = new Map<string, any>();
    usersSnap.docs.forEach((doc: any) => {
      firestoreMap.set(doc.id, doc.data());
    });

    // Sort by creation time (newest first), limit to 50
    const sortedAuthUsers = authResult.users
      .slice()
      .sort((a, b) => {
        const timeA = new Date(a.metadata.creationTime).getTime();
        const timeB = new Date(b.metadata.creationTime).getTime();
        return timeB - timeA;
      })
      .slice(0, 50);

    const usersWithPosts = await Promise.all(
      sortedAuthUsers.map(async (authUser) => {
        const firestoreData = firestoreMap.get(authUser.uid) || {};
        const postsSnap = await db.collection("posts")
          .where("userId", "==", authUser.uid)
          .get();

        const posts = postsSnap.docs.map((doc: any) => {
          const data = doc.data();
          return {
            id: doc.id,
            topic: data.topic || "",
            content: data.content?.substring(0, 100) + "..." || "[empty]",
            createdAt: data.createdAt,
            performance: data.performance || null,
          };
        }).sort((a: any, b: any) => {
          const timeA = a.createdAt?.toMillis?.() || a.createdAt?._seconds || 0;
          const timeB = b.createdAt?.toMillis?.() || b.createdAt?._seconds || 0;
          return timeB - timeA;
        }).slice(0, 10);

        const linkedinDoc = await db.collection("users").doc(authUser.uid).collection("integrations").doc("linkedin").get();
        const hasLinkedIn = linkedinDoc.exists;

        return {
          uid: authUser.uid,
          email: authUser.email || firestoreData.email || "",
          displayName: authUser.displayName || firestoreData.displayName || authUser.email?.split("@")[0] || "Unknown",
          isPro: !!firestoreData.isPro,
          createdAt: firestoreData.createdAt || new Date(authUser.metadata.creationTime),
          totalPosts: posts.length,
          recentPosts: posts,
          hasLinkedIn,
        };
      })
    );

    // ✅ Return ACTUAL total count from Firebase Auth
    res.json({ totalUsers: totalUserCount, users: usersWithPosts });
  } catch (error: unknown) {
    console.error("User data fetching failed:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/users/:userId", async (req: AuthRequest, res) => {
  try {
    const userId = req.params.userId as string;
    const result = await deleteUserEverywhere(userId);

    res.json({ success: true, message: `User ${userId} completely deleted`, result });
  } catch (error: unknown) {
    console.error("User deletion failed:", error);
    res.status(500).json({ error: "Failed to delete user" });
  }
});

router.get("/users/:userId/timeline", async (req: AuthRequest, res) => {
  try {
    const userId = req.params.userId as string;
    const db = getAdminDb();
    const auth = getAdminAuth();

    // 1. Fetch user auth details
    let authUser;
    try {
      authUser = await auth.getUser(userId);
    } catch (e: any) {
      return res.status(404).json({ error: "User not found in Auth system" });
    }

    // 2. Fetch user top-level settings doc
    const userDoc = await db.collection("users").doc(userId).get();
    const userData = userDoc.exists ? userDoc.data() : null;

    // 3. Fetch integrations
    const linkedinDoc = await db.collection("users").doc(userId).collection("integrations").doc("linkedin").get();
    const hasLinkedIn = linkedinDoc.exists;
    const linkedinData = linkedinDoc.exists ? linkedinDoc.data() : null;

    // 4. Fetch posts
    const postsSnap = await db.collection("posts").where("userId", "==", userId).get();
    const posts = postsSnap.docs.map((doc: any) => {
      const d = doc.data();
      return {
        id: doc.id,
        topic: d.topic || "",
        audience: d.audience || "",
        tone: d.tone || "",
        content: d.content || "",
        createdAt: d.createdAt,
        updatedAt: d.updatedAt,
        copiedAt: d.copiedAt || null,
        publishedToLinkedIn: d.publishedToLinkedIn || false,
        rating: d.rating || null,
      };
    });

    // 5. Fetch user analytics events
    const analyticsSnap = await db.collection("analytics").where("userId", "==", userId).get();
    const analyticsEvents = analyticsSnap.docs.map((doc: any) => ({
      id: doc.id,
      ...doc.data(),
    }));

    // 6. Fetch general feedback from MongoDB
    let feedback: any[] = [];
    try {
      feedback = await Feedback.find({ email: authUser.email });
    } catch (e) {
      console.error("Could not fetch feedback for timeline:", e);
    }

    // Assemble the timeline events
    const timelineEvents: any[] = [];

    // A. Signup event
    timelineEvents.push({
      type: "signup",
      title: "Joined PostAura Creator System",
      description: `Account created using ${authUser.providerData?.[0]?.providerId || "Google OAuth"}.`,
      timestamp: new Date(authUser.metadata.creationTime),
      details: { email: authUser.email, uid: userId }
    });

    // B. Onboarding event
    if (userData) {
      const onboardingTime = userData.createdAt?.toDate?.() || new Date(authUser.metadata.creationTime);
      timelineEvents.push({
        type: "onboarding",
        title: "Calibrated AI Creator Identity 🎯",
        description: userData.onboardingCompleted
          ? `Completed the onboarding setup. Persona: ${userData.whoAreYou || "LinkedIn Creator"}`
          : "Started profile calibration.",
        timestamp: onboardingTime,
        details: {
          whoAreYou: userData.whoAreYou || "Not specified",
          writingStyle: userData.writingStyle || "Not specified",
          vibeMix: userData.vibeMix || [],
          audienceType: userData.audienceType || "Not specified",
          customInstructions: userData.customInstructions || ""
        }
      });
    }

    // C. LinkedIn connected event
    if (hasLinkedIn) {
      const connectTime = linkedinData?.connectedAt?.toDate?.() || linkedinData?.updatedAt?.toDate?.() || new Date();
      timelineEvents.push({
        type: "linkedin-connected",
        title: "Connected LinkedIn Profile 🔗",
        description: `Linked LinkedIn account for creator distribution. Profile Name: ${linkedinData?.profileName || "Connected Profile"}`,
        timestamp: connectTime,
        details: { profileName: linkedinData?.profileName || "" }
      });
    }

    // D. Posts generated & published
    posts.forEach((post) => {
      const postTime = post.createdAt?.toDate?.() || new Date();
      timelineEvents.push({
        type: "post-generated",
        title: `Generated Post: ${post.topic || "Untitled Topic"}`,
        description: `Created a ${post.tone || "custom"} LinkedIn post for ${post.audience || "general audience"}.`,
        timestamp: postTime,
        details: {
          id: post.id,
          topic: post.topic,
          tone: post.tone,
          content: post.content,
          rating: post.rating
        }
      });

      if (post.copiedAt) {
        const copyTime = post.copiedAt?.toDate?.() || new Date(postTime.getTime() + 5000);
        timelineEvents.push({
          type: "post-copied",
          title: `Copied Post Content 📋`,
          description: `Copied post text for "${post.topic || "Untitled Topic"}" to clipboard.`,
          timestamp: copyTime,
          details: { postId: post.id, topic: post.topic }
        });
      }

      if (post.publishedToLinkedIn) {
        const publishTime = post.updatedAt?.toDate?.() || new Date(postTime.getTime() + 10000);
        timelineEvents.push({
          type: "linkedin-published",
          title: `Published to LinkedIn 🚀`,
          description: `Successfully published the post "${post.topic || "Untitled Topic"}" directly to their LinkedIn feed.`,
          timestamp: publishTime,
          details: { postId: post.id }
        });
      }
    });

    // E. Analytics events
    analyticsEvents.forEach((ev) => {
      const evTime = ev.timestamp?.toDate?.() || new Date();
      if (ev.type === "linkedin-publish-failed") {
        timelineEvents.push({
          type: "linkedin-publish-failed",
          title: "LinkedIn Distribution Blocked ⚠️",
          description: `Attempted to publish post but failed: ${ev.error || "Token expired or invalid API state."}`,
          timestamp: evTime,
          details: { code: ev.code, error: ev.error }
        });
      } else if (ev.type === "ai-generation-failed") {
        timelineEvents.push({
          type: "ai-generation-failed",
          title: "AI Generation Encountered Error 🛑",
          description: `AI writing prompt failed: ${ev.error || "Gemini model error."}`,
          timestamp: evTime,
          details: { error: ev.error }
        });
      } else if (ev.type === "intent") {
        timelineEvents.push({
          type: "billing-intent",
          title: `Pricing Upgrade Intent: ${ev.plan?.toUpperCase() || "PRO"}`,
          description: `Clicked on the upgrade call-to-action for the ${ev.plan || "pro"} plan.`,
          timestamp: evTime,
          details: { plan: ev.plan }
        });
      }
    });

    // F. Feedbacks
    feedback.forEach((f: any) => {
      const fTime = f.submittedAt || new Date();
      timelineEvents.push({
        type: "feedback-submitted",
        title: `Submitted App Feedback (${f.type}) 💬`,
        description: `Left an in-app comment: "${f.message}"`,
        timestamp: fTime,
        details: { rating: f.rating, page: f.page, message: f.message }
      });
    });

    // Sort all events chronologically, newest first
    const sortedTimeline = timelineEvents.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

    res.json({
      userId,
      user: {
        displayName: authUser.displayName || authUser.email?.split("@")[0] || "Unknown Creator",
        email: authUser.email,
        isPro: !!userData?.isPro,
        planType: userData?.planType || "free",
        createdAt: authUser.metadata.creationTime,
        lastSignInTime: authUser.metadata.lastSignInTime,
        postsAnalyzed: userData?.voiceProfile?.postsAnalyzed || userData?.postsAnalyzed || 0,
        hasLinkedIn
      },
      timeline: sortedTimeline
    });

  } catch (error: any) {
    console.error("User timeline fetching failed:", error);
    res.status(500).json({ error: "Internal server error", details: error.message });
  }
});

router.get("/feedback", async (_req: AuthRequest, res) => {
  try {
    const db = getAdminDb();

    // 1. Fetch general customer reviews / feedback from MongoDB (safe fallback if MongoDB is offline)
    let mongoFeedback: any[] = [];
    try {
      const docs = await Feedback.find({})
        .sort({ submittedAt: -1 })
        .select('-__v')
        .limit(100);
      mongoFeedback = docs.map((f: any) => ({
        _id: f._id.toString(),
        userId: f.userId,
        userName: f.name || "A Creator",
        userEmail: f.email || "",
        type: f.type || "suggestion",
        message: f.message,
        rating: f.rating || 5,
        page: f.page || "dashboard",
        submittedAt: f.submittedAt || new Date(),
        source: "app-feedback",
      }));
    } catch (e: any) {
      console.warn("[Admin] MongoDB feedback lookup skipped or offline:", e.message);
    }

    // 2. Fetch post quality reviews from Firestore analytics
    const firestoreFeedback: any[] = [];
    try {
      const analyticsSnap = await db
        .collection("analytics")
        .where("type", "==", "post-feedback")
        .limit(100)
        .get();

      for (const doc of analyticsSnap.docs) {
        const data = doc.data();
        firestoreFeedback.push({
          _id: doc.id,
          userId: data.userId || "",
          userName: data.userName || "Creator",
          userEmail: data.userEmail || "",
          type: "post-quality",
          message: data.rating === "liked" ? "👍 Rated generated post: Positive / Useful" : "👎 Rated generated post: Needs Improvement",
          rating: data.rating === "liked" ? 5 : 2,
          postRating: data.rating,
          page: "editor",
          postContent: data.postContent || "",
          topic: data.topic || "",
          audience: data.audience || "",
          tone: data.tone || "",
          submittedAt: data.timestamp?.toDate?.() || (data.timestamp ? new Date(data.timestamp) : new Date()),
          source: "post-rating",
        });
      }
    } catch (e: any) {
      console.warn("[Admin] Firestore post-feedback lookup error:", e.message);
    }

    // 3. Collect voice profile corrections from all creators
    const voiceCorrections: Record<string, number> = {
      "too formal": 0,
      "too generic": 0,
      "not my opinion": 0,
      "too long": 0,
    };
    try {
      const usersSnap = await db.collection("users").get();
      usersSnap.docs.forEach((doc: any) => {
        const vp = doc.data()?.voiceProfile;
        if (vp?.corrections && typeof vp.corrections === "object") {
          for (const [key, count] of Object.entries(vp.corrections)) {
            const k = key.toLowerCase();
            voiceCorrections[k] = (voiceCorrections[k] || 0) + (typeof count === "number" ? count : 1);
          }
        }
      });
    } catch (e: any) {
      console.warn("[Admin] Voice corrections count error:", e.message);
    }

    // 4. Combine all customer reviews sorted chronologically descending
    const allFeedback = [...firestoreFeedback, ...mongoFeedback]
      .sort((a: any, b: any) => {
        const timeA = new Date(a.submittedAt).getTime();
        const timeB = new Date(b.submittedAt).getTime();
        return timeB - timeA;
      })
      .slice(0, 100);

    // Compute review summary metrics
    const totalReviews = allFeedback.length;
    const avgRating = totalReviews > 0
      ? (allFeedback.reduce((sum, item) => sum + (item.rating || 5), 0) / totalReviews).toFixed(1)
      : "5.0";

    const typeBreakdown: Record<string, number> = {
      bug: 0,
      feature: 0,
      love: 0,
      hate: 0,
      suggestion: 0,
      "post-quality": 0,
    };
    allFeedback.forEach(f => {
      const t = f.type || "suggestion";
      typeBreakdown[t] = (typeBreakdown[t] || 0) + 1;
    });

    res.json({
      feedback: allFeedback,
      summary: {
        totalReviews,
        avgRating,
        typeBreakdown,
        voiceCorrections,
      },
    });
  } catch (error: unknown) {
    console.error("Feedback fetching failed:", error);
    res.status(500).json({ error: "Failed to fetch feedback" });
  }
});

router.get("/errors", async (_req: AuthRequest, res) => {
  try {
    const errors = await ErrorLog.find({})
      .sort({ timestamp: -1 })
      .select('-__v')
      .limit(100);

    res.json({ errors });
  } catch (error: unknown) {
    console.error("Error logs fetching failed:", error);
    res.status(500).json({ error: "Failed to fetch error logs" });
  }
});

// ── Cache Monitoring & Control ────────────────────────
router.get("/cache", async (_req: AuthRequest, res) => {
  try {
    const db = getAdminDb();

    // 1. Global Trends Cache from system_cache/global_trends
    const trendsSnap = await db.collection("system_cache").doc("global_trends").get();
    let trendsCacheData = null;
    if (trendsSnap.exists) {
      const data = trendsSnap.data();
      const timestamp = data?.timestamp || 0;
      const ageMs = Date.now() - timestamp;
      const isStale = ageMs >= 6 * 60 * 60 * 1000; // 6 hours TTL
      trendsCacheData = {
        status: isStale ? "stale" : "fresh",
        dayKey: data?.dayKey || "",
        timestamp: new Date(timestamp),
        ageMinutes: Math.max(0, Math.round(ageMs / (60 * 1000))),
        ttlHours: 6,
        count: Array.isArray(data?.hooks) ? data.hooks.length : 0,
        items: (data?.hooks || []).slice(0, 30).map((h: any) => ({
          id: h.id,
          topic: h.topic,
          headline: h.headline || h.topic,
          hook: h.hook,
          category: h.category || "General",
          sourceUrl: h.sourceUrl || null,
          isFallback: !!h.id?.startsWith?.("f_"),
          timestamp: h.timestamp || timestamp,
        })),
      };
    } else {
      trendsCacheData = {
        status: "empty",
        dayKey: new Date().toISOString().slice(0, 10),
        timestamp: null,
        ageMinutes: 0,
        ttlHours: 6,
        count: 0,
        items: [],
      };
    }

    // 2. AI Generation Cache (ai_cache)
    let aiCacheCount = 0;
    let aiCacheEntries: any[] = [];
    try {
      const aiCacheSnap = await db.collection("ai_cache").limit(50).get();
      aiCacheCount = aiCacheSnap.size;
      aiCacheEntries = aiCacheSnap.docs.map(doc => {
        const d = doc.data();
        return {
          id: doc.id,
          rawKey: d.rawKey || "(hashed key)",
          contentPreview: d.content ? d.content.substring(0, 120) + "..." : "",
          createdAt: d.createdAt?.toDate?.() || (d.createdAt ? new Date(d.createdAt) : null),
          expiresAt: d.expiresAt?.toDate?.() || (d.expiresAt ? new Date(d.expiresAt) : null),
        };
      });
    } catch (e: any) {
      console.warn("Could not query ai_cache in Firestore:", e.message);
    }

    res.json({
      trendsCache: trendsCacheData,
      aiCache: {
        firestoreCount: aiCacheCount,
        memoryCount: getMemoryCacheSize(),
        recentEntries: aiCacheEntries,
      },
    });
  } catch (err: any) {
    console.error("Cache status fetch failed:", err);
    res.status(500).json({ error: "Failed to fetch cache status", details: err.message });
  }
});

router.post("/cache/refresh-trends", async (_req: AuthRequest, res) => {
  try {
    console.log("[Admin] Force refreshing global trends cache from live news...");
    const updatedHooks = await refreshGlobalTrends(true);
    res.json({
      success: true,
      message: `Refreshed global trends cache with ${updatedHooks.length} fresh headlines`,
      count: updatedHooks.length,
      timestamp: new Date(),
    });
  } catch (err: any) {
    console.error("[Admin] Failed to force refresh trends:", err);
    res.status(500).json({ error: "Failed to refresh trends cache", details: err.message });
  }
});

router.post("/cache/clear-ai", async (_req: AuthRequest, res) => {
  try {
    const db = getAdminDb();
    clearMemoryCache();
    const snap = await db.collection("ai_cache").limit(100).get();
    const batch = db.batch();
    snap.docs.forEach(doc => batch.delete(doc.ref));
    await batch.commit();
    res.json({ success: true, message: `Flushed in-memory cache and purged ${snap.size} Firestore cached items` });
  } catch (err: any) {
    console.error("[Admin] Failed to clear AI cache:", err);
    res.status(500).json({ error: "Failed to clear AI cache", details: err.message });
  }
});

// ── Payment Clicks Tracking ────────────────────────
router.get("/payment-clicks", async (_req: AuthRequest, res) => {
  try {
    const db = getAdminDb();
    // Removed orderBy to avoid composite index requirement - will sort in code
    const snapshot = await db
      .collection("analytics")
      .where("type", "==", "intent")
      .get();

    const clicks: any[] = [];
    for (const doc of snapshot.docs) {
      const data = doc.data();
      const userId = data.userId;
      const plan = data.plan;

      // Get user info
      let userName = "Unknown User";
      let userEmail = "unknown@email.com";
      try {
        const userDoc = await db.collection("users").doc(userId).get();
        if (userDoc.exists) {
          const userData = userDoc.data();
          userName = userData?.name || "Unnamed";
          userEmail = userData?.email || "unknown@email.com";
        }
      } catch (e) {
        console.warn("Could not fetch user info:", e);
      }

      clicks.push({
        _id: doc.id,
        userId,
        userName,
        userEmail,
        plan: plan || "unknown",
        timestamp: data.timestamp?.toDate?.() || new Date(),
      });
    }

    // Sort by timestamp descending, then limit to 100
    const sortedClicks = clicks
      .sort((a: any, b: any) => {
        const timeA = a.timestamp?.getTime?.() || 0;
        const timeB = b.timestamp?.getTime?.() || 0;
        return timeB - timeA;
      })
      .slice(0, 100);

    res.json({ clicks: sortedClicks });
  } catch (error: unknown) {
    console.error("Payment clicks fetch failed:", error);
    res.status(500).json({ error: "Failed to fetch payment clicks" });
  }
});

// ── Image Generation Tracking ──────────────────────
router.get("/images", async (_req: AuthRequest, res) => {
  try {
    const db = getAdminDb();
    // Removed orderBy to avoid composite index requirement - will sort in code
    const snapshot = await db
      .collection("analytics")
      .where("type", "==", "image-generated")
      .get();

    const images: any[] = [];
    for (const doc of snapshot.docs) {
      const data = doc.data();
      const userId = data.userId;

      // Get user info
      let userName = "Unknown User";
      let userEmail = "unknown@email.com";
      try {
        const userDoc = await db.collection("users").doc(userId).get();
        if (userDoc.exists) {
          const userData = userDoc.data();
          userName = userData?.name || "Unnamed";
          userEmail = userData?.email || "unknown@email.com";
        }
      } catch (e) {
        console.warn("Could not fetch user info:", e);
      }

      images.push({
        _id: doc.id,
        userId,
        userName,
        userEmail,
        timestamp: data.timestamp?.toDate?.() || new Date(),
        type: "image-generated",
      });
    }

    // Sort by timestamp descending, then limit to 100
    const sortedImages = images
      .sort((a: any, b: any) => {
        const timeA = a.timestamp?.getTime?.() || 0;
        const timeB = b.timestamp?.getTime?.() || 0;
        return timeB - timeA;
      })
      .slice(0, 100);

    res.json({ images: sortedImages });
  } catch (error: unknown) {
    console.error("Image generation fetch failed:", error);
    res.status(500).json({ error: "Failed to fetch image generations" });
  }
});

// ── Survey Management ──────────────────────────────
router.get("/surveys", async (_req: AuthRequest, res) => {
  try {
    const surveys = await Survey.find({})
      .sort({ createdAt: -1 })
      .select('-__v');

    res.json({ surveys });
  } catch (error: unknown) {
    console.error("Surveys fetching failed:", error);
    res.status(500).json({ error: "Failed to fetch surveys" });
  }
});

router.post("/surveys", async (req: AuthRequest, res) => {
  try {
    const { title, question, options } = req.body;

    if (!title || !question || !Array.isArray(options) || options.length === 0) {
      return res.status(400).json({ error: "Missing required fields: title, question, options" });
    }

    const formattedOptions = options.map((text: string, index: number) => ({
      id: `option-${index}`,
      text,
      count: 0,
    }));

    const survey = new Survey({
      title,
      question,
      options: formattedOptions,
      isActive: true,
    });

    await survey.save();
    res.status(201).json({ survey });
  } catch (error: unknown) {
    console.error("Survey creation failed:", error);
    res.status(500).json({ error: "Failed to create survey" });
  }
});

router.get("/surveys/:surveyId/results", async (req: AuthRequest, res) => {
  try {
    const { surveyId } = req.params;
    const survey = await Survey.findById(surveyId);

    if (!survey) {
      return res.status(404).json({ error: "Survey not found" });
    }

    const responseCount = await SurveyResponse.countDocuments({ surveyId });

    res.json({
      survey,
      totalResponses: responseCount,
      responsePercentages: survey.options.map(opt => ({
        id: opt.id,
        text: opt.text,
        count: opt.count,
        percentage: responseCount > 0 ? ((opt.count / responseCount) * 100).toFixed(1) : 0,
      })),
    });
  } catch (error: unknown) {
    console.error("Survey results fetching failed:", error);
    res.status(500).json({ error: "Failed to fetch survey results" });
  }
});

// ── Post Quality Feedback ──────────────────────────
router.get("/post-feedback", async (_req: AuthRequest, res) => {
  try {
    const db = getAdminDb();
    const snapshot = await db
      .collection("analytics")
      .where("type", "==", "post-feedback")
      .get();

    const feedback: any[] = [];
    for (const doc of snapshot.docs) {
      const data = doc.data();
      feedback.push({
        _id: doc.id,
        userId: data.userId,
        userName: data.userName,
        userEmail: data.userEmail,
        postContent: data.postContent,
        topic: data.topic,
        audience: data.audience,
        tone: data.tone,
        rating: data.rating,
        timestamp: data.timestamp?.toDate?.() || new Date(),
      });
    }

    // Sort by timestamp descending, then limit to 100
    const sortedFeedback = feedback
      .sort((a: any, b: any) => {
        const timeA = a.timestamp?.getTime?.() || 0;
        const timeB = b.timestamp?.getTime?.() || 0;
        return timeB - timeA;
      })
      .slice(0, 100);

    res.json({ feedback: sortedFeedback });
  } catch (error: unknown) {
    console.error("Post feedback fetch failed:", error);
    res.status(500).json({ error: "Failed to fetch post feedback" });
  }
});

router.post("/post-feedback", async (req: AuthRequest, res) => {
  try {
    const { userId, userName, userEmail, postContent, topic, audience, tone, rating } = req.body;

    if (!userId || !rating || !postContent) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    const db = getAdminDb();

    // Save to Firestore analytics collection
    await db.collection("analytics").add({
      type: "post-feedback",
      userId,
      userName,
      userEmail,
      postContent: postContent.substring(0, 500), // Limit content length
      topic,
      audience,
      tone,
      rating, // "liked" or "disliked"
      timestamp: new Date(),
    });

    res.json({ success: true, message: "Feedback recorded" });
  } catch (error: unknown) {
    console.error("Post feedback save failed:", error);
    res.status(500).json({ error: "Failed to save feedback" });
  }
});

export default router;
