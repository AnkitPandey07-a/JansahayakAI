import { describe, expect, it } from "vitest";
import {
  analyzeDocuments,
  evaluateCriteria,
  evaluateRecommendationMatch,
} from "../src/modules/eligibility/matching.service.js";

describe("automatic eligibility matching", () => {
  it("calculates matched, failed and unknown criteria deterministically", () => {
    const user = {
      profile: {
        dateOfBirth: new Date(`${new Date().getFullYear() - 25}-06-15`),
        annualIncome: 150000,
        gender: "Female",
        socialCategory: "SC",
        state: "Punjab",
        occupation: "Student",
        maritalStatus: "Single",
      },
    };
    const scheme = {
      eligibility: {
        minAge: 18,
        maxAge: 30,
        maxIncome: 200000,
        gender: "Female",
        socialCategories: ["SC", "ST"],
        states: ["Punjab"],
        occupations: ["Student"],
        maritalStatus: "Single",
      },
    };

    const evaluation = evaluateCriteria(user, scheme, []);
    expect(evaluation.every((criterion) => criterion.status === "MATCHED")).toBe(true);
  });

  it("reports missing and already available documents without requesting duplicates", () => {
    const scheme = {
      title: "Test Scholarship",
      requiredDocuments: ["Aadhaar", "Income Certificate", "Academic Enrollment Certificate"],
    };
    const documents = [
      {
        _id: "existing-aadhaar",
        documentType: "AADHAAR",
        status: "completed",
        expiresAt: null,
      },
      {
        _id: "existing-income",
        documentType: "INCOME_CERTIFICATE",
        status: "completed",
        expiresAt: null,
      },
    ];

    const result = analyzeDocuments(scheme, documents);
    expect(result.available).toHaveLength(2);
    expect(result.missing.map((item) => item.documentType)).toContain("ACADEMIC_ENROLLMENT_CERTIFICATE");
  });

  it("identifies expired documents", () => {
    const result = analyzeDocuments(
      { title: "Expired Test", requiredDocuments: ["Income Certificate"] },
      [{
        _id: "expired-income",
        documentType: "INCOME_CERTIFICATE",
        status: "completed",
        expiresAt: new Date("2020-01-01"),
      }]
    );
    expect(result.expired).toHaveLength(1);
    expect(result.missing).toHaveLength(0);
  });

  it("identifies documents already marked expired even when no expiry date is present", () => {
    const result = analyzeDocuments(
      { title: "Expired Test", requiredDocuments: ["Income Certificate"] },
      [{
        _id: "expired-income",
        documentType: "INCOME_CERTIFICATE",
        status: "expired",
        expiresAt: null,
      }]
    );
    expect(result.expired).toHaveLength(1);
    expect(result.missing).toHaveLength(0);
  });

  it("matches district criteria case-insensitively and treats Any as a wildcard", () => {
    const evaluation = evaluateCriteria(
      { profile: { district: "Ludhiana", state: "punjab" } },
      { eligibility: { districts: ["LUDHIANA"], states: ["Any"] } },
      []
    );
    expect(evaluation.every((criterion) => criterion.status === "MATCHED")).toBe(true);
  });

  it("does not treat a missing fact as a failed mandatory criterion", () => {
    const evaluation = evaluateCriteria(
      { profile: {} },
      {
        eligibility: {
          minAge: 18,
          maxAge: 60,
          maxIncome: 200000,
        },
      },
      []
    );
    expect(evaluation).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ fieldName: "age", status: "UNKNOWN" }),
        expect.objectContaining({ fieldName: "annualIncome", status: "UNKNOWN" }),
      ])
    );
  });

  it("returns FAILED for a verified mandatory criterion mismatch", () => {
    const evaluation = evaluateCriteria(
      {
        profile: {
          dateOfBirth: new Date(`${new Date().getFullYear() - 70}-06-15`),
          annualIncome: 300000,
        },
      },
      {
        eligibility: {
          minAge: 18,
          maxAge: 60,
          maxIncome: 200000,
        },
      },
      []
    );
    expect(evaluation).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ fieldName: "age", status: "FAILED" }),
        expect.objectContaining({ fieldName: "annualIncome", status: "FAILED" }),
      ])
    );
  });

  it("counts age range as one matched criterion and recommends exactly two independent matches", () => {
    const evaluation = evaluateCriteria(
      {
        profile: {
          dateOfBirth: new Date(`${new Date().getFullYear() - 25}-06-15`),
          state: "Uttar Pradesh",
        },
      },
      { eligibility: { minAge: 18, maxAge: 35, states: ["Uttar Pradesh"] } }
    );

    expect(evaluateRecommendationMatch(evaluation)).toMatchObject({
      matchCount: 2,
      matchedCriteria: ["age", "state"],
      failedCriteria: [],
      recommendationEligible: true,
    });
  });

  it("does not recommend zero-match, one-match, or no-criteria schemes", () => {
    const zeroMatches = evaluateCriteria(
      { profile: { state: "Bihar" } },
      { eligibility: { states: ["Uttar Pradesh"] } }
    );
    const oneMatch = evaluateCriteria(
      { profile: { state: "Uttar Pradesh" } },
      { eligibility: { states: ["Uttar Pradesh"] } }
    );
    const noCriteria = evaluateCriteria({ profile: { state: "Uttar Pradesh" } }, { eligibility: {} });

    expect(evaluateRecommendationMatch(zeroMatches).recommendationEligible).toBe(false);
    expect(evaluateRecommendationMatch(oneMatch).matchCount).toBe(1);
    expect(evaluateRecommendationMatch(oneMatch).recommendationEligible).toBe(false);
    expect(evaluateRecommendationMatch(noCriteria)).toMatchObject({
      matchCount: 0,
      recommendationEligible: false,
    });
  });

  it("disqualifies a scheme with a failed criterion even when two others match", () => {
    const evaluation = evaluateCriteria(
      {
        profile: {
          dateOfBirth: new Date(`${new Date().getFullYear() - 25}-06-15`),
          state: "Uttar Pradesh",
          socialCategory: "General",
        },
      },
      {
        eligibility: {
          minAge: 18,
          maxAge: 35,
          states: ["Uttar Pradesh"],
          socialCategories: ["SC"],
        },
      }
    );

    expect(evaluateRecommendationMatch(evaluation)).toMatchObject({
      matchCount: 2,
      failedCriteria: ["socialCategory"],
      recommendationEligible: false,
    });
  });

  it("keeps missing profile data UNKNOWN and does not count verified document facts as profile matches", () => {
    const evaluation = evaluateCriteria(
      { profile: {} },
      { eligibility: { minAge: 18, maxAge: 35, maxIncome: 500000, states: ["Uttar Pradesh"] } },
      [
        { fieldName: "dateOfBirth", value: "2000-01-01", verificationStatus: "VERIFIED" },
        { fieldName: "annualFamilyIncome", value: 100000, verificationStatus: "VERIFIED" },
        { fieldName: "state", value: "Uttar Pradesh", verificationStatus: "VERIFIED" },
      ]
    );

    expect(evaluateRecommendationMatch(evaluation)).toMatchObject({
      matchCount: 0,
      matchedCriteria: [],
      unknownCriteria: ["age", "annualIncome", "state"],
      recommendationEligible: false,
    });
  });

  it("treats Any as unrestricted and counts duplicate criterion keys only once", () => {
    const unrestricted = evaluateCriteria(
      { profile: { state: "Uttar Pradesh", district: "Lucknow", socialCategory: "General" } },
      {
        eligibility: {
          states: ["Any"],
          districts: ["Any"],
          socialCategories: ["Any"],
        },
      }
    );

    const duplicateCriteria = evaluateRecommendationMatch([
      { fieldName: "age", status: "MATCHED" },
      { fieldName: "dateOfBirth", status: "MATCHED" },
      { fieldName: "state", status: "MATCHED" },
      { fieldName: "State", status: "MATCHED" },
    ]);

    expect(unrestricted).toEqual([]);
    expect(duplicateCriteria).toMatchObject({
      matchCount: 2,
      matchedCriteria: ["age", "state"],
      recommendationEligible: true,
    });
  });

  it("does not hide an explicit failure behind a duplicate match", () => {
    const result = evaluateRecommendationMatch([
      { fieldName: "state", status: "MATCHED" },
      { fieldName: "State", status: "FAILED" },
      { fieldName: "age", status: "MATCHED" },
    ]);

    expect(result).toMatchObject({
      matchCount: 1,
      failedCriteria: ["state"],
      recommendationEligible: false,
    });
  });

  it("evaluates education level from the citizen profile", () => {
    const matched = evaluateCriteria(
      { profile: { educationLevel: "Undergraduate" } },
      { eligibility: { educationLevels: ["Undergraduate", "Postgraduate"] } }
    );
    const missing = evaluateCriteria(
      { profile: {} },
      { eligibility: { educationLevels: ["Undergraduate"] } }
    );

    expect(matched).toEqual([
      expect.objectContaining({ fieldName: "educationLevel", status: "MATCHED" }),
    ]);
    expect(missing).toEqual([
      expect.objectContaining({ fieldName: "educationLevel", status: "UNKNOWN" }),
    ]);
  });
});
