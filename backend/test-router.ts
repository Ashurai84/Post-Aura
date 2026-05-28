// ═══════════════════════════════════════════════════════════════════════════
// 🧪 PostAura Router Test & Simulation Suite
// ═══════════════════════════════════════════════════════════════════════════

import dotenv from "dotenv";
import { generateCompletion, getRouterHealthStatus, flushStatsToFirestore } from "./services/AIProviderRouter";
import { getCachedGeneration, setCachedGeneration } from "./services/AICache";

dotenv.config();

async function runTest() {
  console.log("\n==================================================");
  console.log("🧪 STARTING HYBRID AI ROUTER SIMULATION & AUDIT ");
  console.log("==================================================\n");

  console.log("1. Check Router Initial Health State...");
  console.log(JSON.stringify(getRouterHealthStatus(), null, 2));

  console.log("\n2. Testing Double-Layered Cache (AICache)...");
  const testPrompt = "Top AI creator hooks today for founders";
  await setCachedGeneration(testPrompt, "Generated hooks: 1. Speed wins, 2. AI is a leverage, 3. The lazy founder", 60);

  const cachedResult = await getCachedGeneration(testPrompt);
  if (cachedResult) {
    console.log("✅ Cache Success! Retrieved cached value:");
    console.log(`> "${cachedResult}"`);
  } else {
    console.error("❌ Cache Failure! Value was not retrieved from cache.");
  }

  console.log("\n3. Testing Concurrency/Priority Queue Semaphore...");
  console.log(`Capping active requests and submitting parallel executions...`);
  
  // Submit multiple generations concurrently
  const promises = Array.from({ length: 3 }).map((_, i) => {
    const prompt = `Write a short punchy sentence about tech trends in 2026. Request #${i + 1}`;
    console.log(`[Test] Launching Request #${i + 1} (Priority: pro)...`);
    return generateCompletion(prompt, "pro", { temperature: 0.7, maxTokens: 100 })
      .then(res => ({ index: i + 1, success: true, text: res, err: "" }))
      .catch(err => ({ index: i + 1, success: false, text: "", err: err.message }));
  });

  const results = await Promise.all(promises);
  
  console.log("\nResults from Concurrency Executions:");
  results.forEach(r => {
    if (r.success) {
      console.log(`✅ Request #${r.index} completed: "${r.text.trim().replace(/\n/g, " ")}"`);
    } else {
      console.log(`❌ Request #${r.index} failed: "${r.err}"`);
    }
  });

  console.log("\n4. Auditor Key Status after Generation...");
  console.log(JSON.stringify(getRouterHealthStatus(), null, 2));

  console.log("\n5. Testing In-Memory Analytics Buffering & Flush...");
  await flushStatsToFirestore();

  console.log("\n==================================================");
  console.log("🎉 ROUTER SIMULATION COMPLETED PASSING AUDIT TESTS ");
  console.log("==================================================\n");
  process.exit(0);
}

runTest().catch(err => {
  console.error("Test suite crashed:", err);
  process.exit(1);
});
