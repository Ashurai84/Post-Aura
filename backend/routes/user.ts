import express from "express";
import { verifyFirebaseToken, AuthRequest } from "../middleware/auth";
import { deletePostForUser, deleteUserEverywhere } from "../services/deletion.service";
import { getAdminDb, FieldValue } from "../services/firebaseAdmin";

const router = express.Router();

/**
 * @route   GET /api/user/settings
 * @desc    Get the current AI Identity settings for the user
 * @access  Private
 */
router.get("/settings", verifyFirebaseToken, async (req: AuthRequest, res) => {
  const userId = req.user?.uid;

  if (!userId) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  try {
    const db = getAdminDb();
    const userRef = db.collection("users").doc(userId);
    const doc = await userRef.get();

    const defaultSettings = {
      vibeMix: [],
      whoAreYou: "",
      emojiStyle: 1,
      defaultSignoff: "",
      audienceType: "",
      writingStyle: "",
      customInstructions: "",
      settingsVersion: 1
    };

    if (!doc.exists) {
      console.log(`[PostAura] Provisioning default settings for new user doc: ${userId}`);
      const defaultDbSettings = {
        ...defaultSettings,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp()
      };
      await userRef.set(defaultDbSettings, { merge: true });
      return res.json({ success: true, settings: defaultSettings });
    }

    const data = doc.data() || {};
    
    // Check if fields are missing; if so, create/merge them
    let needsUpdate = false;
    const settings: Record<string, any> = {};

    const fields = [
      { key: "vibeMix", default: [] },
      { key: "whoAreYou", default: "" },
      { key: "emojiStyle", default: 1 },
      { key: "defaultSignoff", default: "" },
      { key: "audienceType", default: "" },
      { key: "writingStyle", default: "" },
      { key: "customInstructions", default: "" },
      { key: "settingsVersion", default: 1 }
    ];

    for (const field of fields) {
      if (data[field.key] === undefined) {
        settings[field.key] = field.default;
        needsUpdate = true;
      } else {
        settings[field.key] = data[field.key];
      }
    }

    let dbUpdates: Record<string, any> = {};
    if (!data.createdAt) {
      dbUpdates.createdAt = FieldValue.serverTimestamp();
      needsUpdate = true;
    }
    if (!data.updatedAt) {
      dbUpdates.updatedAt = FieldValue.serverTimestamp();
      needsUpdate = true;
    }

    if (needsUpdate) {
      console.log(`[PostAura] Backfilling missing settings fields for user: ${userId}`);
      const fullDbUpdates = {
        ...settings,
        ...dbUpdates,
        updatedAt: FieldValue.serverTimestamp()
      };
      await userRef.set(fullDbUpdates, { merge: true });
    }

    return res.json({ success: true, settings });
  } catch (error: any) {
    console.error("[PostAura] Failed to retrieve settings:", error);
    return res.status(500).json({ 
      error: "Failed to retrieve user settings.", 
      details: error.message 
    });
  }
});

/**
 * @route   POST /api/user/settings
 * @desc    Update AI Identity settings for the user
 * @access  Private
 */
router.post("/settings", verifyFirebaseToken, async (req: AuthRequest, res) => {
  const userId = req.user?.uid;

  if (!userId) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const {
    vibeMix,
    whoAreYou,
    emojiStyle,
    defaultSignoff,
    audienceType,
    writingStyle,
    customInstructions
  } = req.body;

  // Validation
  if (vibeMix !== undefined && (!Array.isArray(vibeMix) || vibeMix.some(v => typeof v !== "string"))) {
    return res.status(400).json({ error: "vibeMix must be an array of strings" });
  }
  if (whoAreYou !== undefined && typeof whoAreYou !== "string") {
    return res.status(400).json({ error: "whoAreYou must be a string" });
  }
  if (emojiStyle !== undefined && typeof emojiStyle !== "number") {
    return res.status(400).json({ error: "emojiStyle must be a number" });
  }
  if (defaultSignoff !== undefined && typeof defaultSignoff !== "string") {
    return res.status(400).json({ error: "defaultSignoff must be a string" });
  }
  if (audienceType !== undefined && typeof audienceType !== "string") {
    return res.status(400).json({ error: "audienceType must be a string" });
  }
  if (writingStyle !== undefined && typeof writingStyle !== "string") {
    return res.status(400).json({ error: "writingStyle must be a string" });
  }
  if (customInstructions !== undefined && typeof customInstructions !== "string") {
    return res.status(400).json({ error: "customInstructions must be a string" });
  }

  try {
    const db = getAdminDb();
    const userRef = db.collection("users").doc(userId);

    const doc = await userRef.get();
    const data = doc.data();

    const updates: Record<string, any> = {
      updatedAt: FieldValue.serverTimestamp(),
      settingsVersion: 1
    };

    if (!doc.exists || !data?.createdAt) {
      updates.createdAt = FieldValue.serverTimestamp();
    }

    if (vibeMix !== undefined) updates.vibeMix = vibeMix;
    if (whoAreYou !== undefined) updates.whoAreYou = whoAreYou;
    if (emojiStyle !== undefined) updates.emojiStyle = emojiStyle;
    if (defaultSignoff !== undefined) updates.defaultSignoff = defaultSignoff;
    if (audienceType !== undefined) updates.audienceType = audienceType;
    if (writingStyle !== undefined) updates.writingStyle = writingStyle;
    if (customInstructions !== undefined) updates.customInstructions = customInstructions;

    console.log(`[PostAura] Saving settings updates for user: ${userId}`);
    await userRef.set(updates, { merge: true });

    // Omit FieldValue properties from response to avoid JSON serialization failure
    const responseSettings = { ...updates };
    delete responseSettings.createdAt;
    delete responseSettings.updatedAt;

    return res.json({ 
      success: true, 
      message: "Settings saved successfully", 
      settings: responseSettings 
    });
  } catch (error: any) {
    console.error("[PostAura] Failed to save settings:", error);
    return res.status(500).json({ 
      error: "Failed to save user settings.", 
      details: error.message 
    });
  }
});

/**
 * @route   DELETE /api/user/delete-account
 * @desc    Permanently deletes a user's account and all associated data from everywhere.
 * @access  Private
 */
router.delete("/delete-account", verifyFirebaseToken, async (req: AuthRequest, res) => {
  const userId = req.user?.uid;

  if (!userId) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  try {
    console.log(`[PostAura] Initiating full account deletion for user: ${userId}`);
    const result = await deleteUserEverywhere(userId);
    console.log(`[PostAura] Account deletion complete for ${userId}:`, result);

    res.json({ 
      success: true, 
      message: "Account and all associated data have been permanently deleted." 
    });
  } catch (error: any) {
    console.error("[PostAura] Account deletion failed:", error);
    res.status(500).json({ 
      error: "Failed to delete account. Please contact support if the issue persists.",
      details: error.message 
    });
  }
});

router.delete("/posts/:postId", verifyFirebaseToken, async (req: AuthRequest, res) => {
  const userId = req.user?.uid;
  const rawPostId = req.params.postId;
  const postId = Array.isArray(rawPostId) ? rawPostId[0] : rawPostId;

  if (!userId || !postId) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  try {
    const result = await deletePostForUser(userId, postId);
    if (!result.deleted) {
      return res.status(result.status).json({ error: result.error });
    }

    res.json({
      success: true,
      message: "Post permanently deleted.",
      analyticsDeleted: result.analyticsDeleted,
    });
  } catch (error: any) {
    console.error("[PostAura] Post deletion failed:", error);
    res.status(500).json({ error: "Failed to delete post.", details: error.message });
  }
});

export default router;
