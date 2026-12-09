import { describe, it, expect } from "vitest";
import { formatSchemeForRAG, chunkSchemeText } from "../src/modules/ai/rag.service.js";
import { classifyIntentAndTools } from "../src/modules/ai/agent.service.js";

describe("RAG Formatting & Agent Routing", () => {
  it("should format scheme document into clean RAG text", () => {
    const scheme = {
      title: "PM Kisan",
      description: "Financial assistance for farmers.",
      ministry: "Ministry of Agriculture",
      category: "Agriculture",
      eligibility: {
        minAge: 18,
        maxAge: 60,
        occupations: ["Farmer"],
        states: ["Punjab"],
      },
      benefits: ["₹6000 per year in 3 installments"],
      requiredDocuments: ["Aadhaar", "Land Record"],
    };

    const formatted = formatSchemeForRAG(scheme);
    expect(formatted).toContain("Scheme Name: PM Kisan");
    expect(formatted).toContain("Ministry:\nMinistry of Agriculture");
    expect(formatted).toContain("- ₹6000 per year in 3 installments");
    expect(formatted).toContain("- Aadhaar");
    expect(formatted).toContain("Eligibility Criteria:");
    expect(formatted).toContain("Occupations: Farmer");
    expect(formatted).toContain("States: Punjab");
  });

  it("should chunk RAG text into section aware chunks", () => {
    const text = "Scheme Name: PM Kisan\n\nDescription:\nFinancial assistance for farmers.\n\nBenefits:\nFinancial support of 6000 INR per year.";
    const chunks = chunkSchemeText(text, { schemeTitle: "PM Kisan" });
    expect(chunks.length).toBeGreaterThan(0);
    expect(chunks[0].metadata.schemeTitle).toBe("PM Kisan");
  });

  it("should classify farmer scheme query correctly", () => {
    const intentResult = classifyIntentAndTools("Am I eligible for PM Kisan farmer scheme?");
    expect(intentResult.tools).toContain("eligibilityCheck");
  });

  it("should classify weather/sports query as IRRELEVANT with no tools", () => {
    const intentResult = classifyIntentAndTools("What is today's weather forecast?");
    expect(intentResult.intent).toBe("IRRELEVANT");
    expect(intentResult.tools.length).toBe(0);
  });
});
