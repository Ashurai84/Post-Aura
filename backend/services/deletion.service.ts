import type admin from "firebase-admin";
import { getAdminAuth, getAdminDb } from "./firebaseAdmin";
import { Feedback } from "../models/Feedback.model";
import { SurveyResponse } from "../models/Survey.model";

type Firestore = admin.firestore.Firestore;
type Query = admin.firestore.Query;
type DocumentReference = admin.firestore.DocumentReference;

async function deleteQueryInBatches(db: Firestore, query: Query, batchSize = 450): Promise<number> {
  let deleted = 0;

  while (true) {
    const snapshot = await query.limit(batchSize).get();
    if (snapshot.empty) return deleted;

    const batch = db.batch();
    snapshot.docs.forEach((doc) => batch.delete(doc.ref));
    await batch.commit();
    deleted += snapshot.size;

    if (snapshot.size < batchSize) return deleted;
  }
}

async function recursiveDelete(db: Firestore, ref: DocumentReference): Promise<void> {
  const firestoreWithRecursiveDelete = db as Firestore & {
    recursiveDelete?: (reference: DocumentReference) => Promise<void>;
  };

  if (typeof firestoreWithRecursiveDelete.recursiveDelete === "function") {
    await firestoreWithRecursiveDelete.recursiveDelete(ref);
    return;
  }

  await ref.delete();
}

export async function deletePostForUser(userId: string, postId: string) {
  const db = getAdminDb();
  const postRef = db.collection("posts").doc(postId);
  const postDoc = await postRef.get();

  if (!postDoc.exists) {
    return { deleted: false as const, status: 404, error: "Post not found" };
  }

  if (postDoc.data()?.userId !== userId) {
    return { deleted: false as const, status: 403, error: "Unauthorized" };
  }

  await recursiveDelete(db, postRef);
  const analyticsDeleted = await deleteQueryInBatches(
    db,
    db.collection("analytics").where("postId", "==", postId),
  );

  return { deleted: true as const, analyticsDeleted };
}

export async function deleteUserEverywhere(userId: string) {
  const db = getAdminDb();
  const auth = getAdminAuth();

  const postsDeleted = await deleteQueryInBatches(
    db,
    db.collection("posts").where("userId", "==", userId),
  );
  const analyticsDeleted = await deleteQueryInBatches(
    db,
    db.collection("analytics").where("userId", "==", userId),
  );

  const userRef = db.collection("users").doc(userId);
  await recursiveDelete(db, userRef);

  let feedbackDeleted = 0;
  let surveyDeleted = 0;
  try {
    const feedbackResult = await Feedback.deleteMany({ userId });
    const surveyResult = await SurveyResponse.deleteMany({ userId });
    feedbackDeleted = feedbackResult.deletedCount || 0;
    surveyDeleted = surveyResult.deletedCount || 0;
  } catch (error) {
    console.warn("[PostAura] MongoDB cleanup failed:", (error as Error).message);
  }

  try {
    await auth.deleteUser(userId);
  } catch (error: any) {
    if (error?.code !== "auth/user-not-found") throw error;
  }

  return {
    postsDeleted,
    analyticsDeleted,
    feedbackDeleted,
    surveyDeleted,
  };
}
