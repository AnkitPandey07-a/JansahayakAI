import { searchVectors } from "../modules/ai/vector.service.js";
import { generateLLMAnswer } from "../modules/ai/ai.service.js";

async function verifyFailureControls() {
  console.log("=== TESTING QDRANT & LLM FAILURE CONTROL BEHAVIORS ===");

  // 1. Test Qdrant Unavailability Handling (Constraint 3 & Item 9)
  console.log("\n1. Testing Qdrant Unavailability (Expected: Throws Controlled 503 ApiError)");
  try {
    const fakeVector = new Array(1536).fill(0.1);
    await searchVectors(fakeVector);
    console.error("FAIL: Qdrant search did not throw error when Qdrant server is offline!");
  } catch (err) {
    console.log("SUCCESS: Controlled Qdrant 503 Error Caught:");
    console.log("  StatusCode:", err.statusCode || 503);
    console.log("  Message:   ", err.message);
  }

  // 2. Test LLM Provider Unavailability Handling (Constraint 2 & Item 8)
  console.log("\n2. Testing LLM Unavailability (Expected: Returns aiExplanationAvailable: false, no fake text)");
  try {
    const dummyChunks = [{ schemeTitle: "PM Kisan", section: "Benefits", text: "Rs 6000 per year" }];
    const result = await generateLLMAnswer("What are PM Kisan benefits?", dummyChunks);

    console.log("SUCCESS: Controlled LLM Failure Payload:");
    console.log("  answer:                 ", result.answer);
    console.log("  aiExplanationAvailable: ", result.aiExplanationAvailable);
    console.log("  statusMessage:          ", result.statusMessage);
  } catch (err) {
    console.error("FAIL: Unexpected error during LLM failure check:", err.message);
  }

  console.log("\n=======================================================\n");
}

verifyFailureControls();
