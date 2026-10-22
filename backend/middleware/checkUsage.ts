import { Response, NextFunction } from "express";
import { AuthRequest } from "./auth";
import { getAdminDb, FieldValue } from "../services/firebaseAdmin";

export async function checkUsage(req: AuthRequest, res: Response, next: NextFunction) {
  if (process.env.NODE_ENV !== "production") {
    return next();
  }
  if (!req.user) return res.status(401).json({ error: "Unauthorized" });

  const userRef = getAdminDb().collection("users").doc(req.user.uid);
  const userDoc = await userRef.get();

  if (!userDoc.exists) {
    // Create user doc if it doesn't exist (e.g., first generation)
    const newUser = {
      freeGenerationsUsed: 0,
      isPro: false,
      planType: "free",
      planActivatedAt: null,
      planExpiresAt: null,
      razorpayPaymentId: null,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    };
    await userRef.set(newUser);
    return next();
  }

  const userData = userDoc.data();
  if (userData?.isPro === true) {
    // Check if plan is still active
    if (userData.planExpiresAt && userData.planExpiresAt.toDate() < new Date()) {
      // Plan expired
      await userRef.update({ isPro: false, planType: "free" });
    } else {
      return next();
    }
  }

  const freeGenerationsUsed = userData?.freeGenerationsUsed || 0;
  if (freeGenerationsUsed >= 3) {
    return res.status(402).json({ 
      code: "UPGRADE_REQUIRED", 
      error: "You’ve used all 3 free trial generations. Upgrade to Aura+ for unlimited AI writing, post scoring, hooks, and LinkedIn publishing." 
    });
  }

  next();
}

export async function incrementUsage(userId: string) {
  const userRef = getAdminDb().collection("users").doc(userId);

  await userRef.set({
    freeGenerationsUsed: FieldValue.increment(1),
    updatedAt: FieldValue.serverTimestamp(),
  }, { merge: true });
}
