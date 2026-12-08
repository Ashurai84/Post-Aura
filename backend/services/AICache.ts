// ═══════════════════════════════════════════════════════════════════════════
// 🚀 PostAura Double-Layered TTL Cache Service (Memory + Firestore)
// ═══════════════════════════════════════════════════════════════════════════
// Caches AI generations (like trend inspiration or hooks) with custom TTL.
// Fast in-memory resolution prevents database read overhead.
// ═══════════════════════════════════════════════════════════════════════════

import crypto from "crypto";
import { getAdminDb } from "./firebaseAdmin";

interface CacheEntry {
  content: string;
  expiresAt: number; // epoch millisecond timestamp
}

// ── In-Memory Cache ─────────────────────────────────────────────────────────
const memoryCache = new Map<string, CacheEntry>();

export function getMemoryCacheSize(): number {
  return memoryCache.size;
}

export function clearMemoryCache(): void {
  memoryCache.clear();
}

/**
 * Cleanup expired memory cache entries periodically to prevent leaks.
 */
setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of memoryCache.entries()) {
    if (now >= entry.expiresAt) {
      memoryCache.delete(key);
    }
  }
}, 300000).unref?.(); // Every 5 minutes

// ── Core Caching APIs ────────────────────────────────────────────────────────

/**
 * Gets a cached generation.
 * Looks up in-memory first, then falls back to Firestore.
 */
export async function getCachedGeneration(cacheKey: string): Promise<string | null> {
  const now = Date.now();
  const hashedKey = hashKey(cacheKey);

  // 1. Look up in Memory Cache
  const memEntry = memoryCache.get(hashedKey);
  if (memEntry) {
    if (now < memEntry.expiresAt) {
      console.log(`[AICache] Memory Hit | Key: ${cacheKey.slice(0, 40)}...`);
      return memEntry.content;
    }
    // Expired in-memory, delete
    memoryCache.delete(hashedKey);
  }

  // 2. Look up in Firestore Cache
  try {
    const db = getAdminDb();
    const docRef = db.collection("ai_cache").doc(hashedKey);
    const docSnap = await docRef.get();

    if (docSnap.exists) {
      const data = docSnap.data();
      if (data) {
        const expiresAtDate = data.expiresAt?.toDate() as Date | undefined;

        if (expiresAtDate && expiresAtDate.getTime() > now) {
          console.log(`[AICache] Firestore Hit | Key: ${cacheKey.slice(0, 40)}...`);
          const content = data.content || "";

          // Hydrate back into Memory Cache
          memoryCache.set(hashedKey, {
            content,
            expiresAt: expiresAtDate.getTime(),
          });

          return content;
        }
      }

      // Expired in Firestore, delete document to keep DB clean
      console.log(`[AICache] Firestore Expired | Cleaning document: ${hashedKey}`);
      docRef.delete().catch(err => console.warn(`[AICache] Async delete failed for expired doc:`, err.message));
    }
  } catch (err: any) {
    console.error("[AICache] Firestore read error:", err.message || err);
  }

  return null;
}

/**
 * Sets a cached generation in both in-memory Map and Firestore.
 */
export async function setCachedGeneration(
  cacheKey: string,
  content: string,
  ttlSeconds = 1800 // Default to 30 minutes (1800 seconds)
): Promise<void> {
  if (!content) return;

  const now = Date.now();
  const hashedKey = hashKey(cacheKey);
  const expirationMs = now + ttlSeconds * 1000;
  const expiresAtDate = new Date(expirationMs);

  // 1. Save to Memory Cache
  memoryCache.set(hashedKey, {
    content,
    expiresAt: expirationMs,
  });

  // 2. Save to Firestore
  try {
    const db = getAdminDb();
    await db.collection("ai_cache").doc(hashedKey).set({
      content,
      expiresAt: expiresAtDate,
      createdAt: new Date(now),
      rawKey: cacheKey.slice(0, 200), // kept for admin debugging/visibility
    });
    console.log(`[AICache] Saved | Key: ${cacheKey.slice(0, 40)}... (TTL: ${ttlSeconds}s)`);
  } catch (err: any) {
    console.error("[AICache] Firestore write error:", err.message || err);
  }
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function hashKey(key: string): string {
  return crypto.createHash("sha256").update(key).digest("hex");
}
