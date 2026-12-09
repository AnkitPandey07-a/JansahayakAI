import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  ensureCurrentCitizenEligibilityReports: vi.fn(),
  recalculateCitizenEligibility: vi.fn(),
  getCitizenEligibilityReport: vi.fn(),
  schemeFind: vi.fn(),
  searchSchemeKnowledge: vi.fn(),
}));

vi.mock("../src/modules/eligibility/matching.service.js", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    ensureCurrentCitizenEligibilityReports: (...args) =>
      mocks.ensureCurrentCitizenEligibilityReports(...args),
    recalculateCitizenEligibility: (...args) =>
      mocks.recalculateCitizenEligibility(...args),
    getCitizenEligibilityReport: (...args) =>
      mocks.getCitizenEligibilityReport(...args),
  };
});

vi.mock("../src/modules/scheme/scheme.model.js", () => ({
  default: {
    find: (...args) => mocks.schemeFind(...args),
  },
}));

vi.mock("../src/modules/ai/rag.service.js", () => ({
  searchSchemeKnowledge: (...args) => mocks.searchSchemeKnowledge(...args),
}));

import { getMyEligibleSchemes } from "../src/modules/eligibility/eligibility.controller.js";

describe("getMyEligibleSchemes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("groups reports and includes scheme details for citizen pages", async () => {
    const reports = [
      {
        scheme: "eligible-id",
        schemeId: "eligible-id",
        schemeTitle: "Old eligible title",
        finalStatus: "eligible",
        eligibilityPercentage: 90,
        calculationBreakdown: { matched: 2, failed: 0 },
        criteriaEvaluation: [
          { fieldName: "age", status: "MATCHED" },
          { fieldName: "state", status: "MATCHED" },
        ],
      },
      {
        scheme: "incomplete-id",
        schemeId: "incomplete-id",
        schemeTitle: "Incomplete Scheme",
        finalStatus: "semi_eligible",
        eligibilityPercentage: 90,
        calculationBreakdown: { matched: 1, failed: 0 },
        criteriaEvaluation: [
          { fieldName: "state", status: "MATCHED" },
          { fieldName: "socialCategory", status: "MATCHED" },
        ],
        eligibleCriteria: [
          { fieldName: "state", status: "MATCHED" },
          { fieldName: "socialCategory", status: "MATCHED" },
        ],
      },
      {
        scheme: "ineligible-id",
        schemeId: "ineligible-id",
        schemeTitle: "Ineligible Scheme",
        finalStatus: "not_eligible",
        eligibilityPercentage: 20,
        calculationBreakdown: { matched: 1, failed: 1 },
      },
      {
        scheme: "no-match-id",
        schemeId: "no-match-id",
        schemeTitle: "No Matched Criteria",
        finalStatus: "semi_eligible",
        eligibilityPercentage: 0,
        calculationBreakdown: { matched: 0, failed: 0 },
        criteriaEvaluation: [{ fieldName: "annualIncome", status: "UNKNOWN" }],
      },
      ...Array.from({ length: 10 }, (_, index) => ({
        scheme: `unknown-${index}`,
        schemeId: `unknown-${index}`,
        schemeTitle: `Unknown Scheme ${index}`,
        finalStatus: "semi_eligible",
        eligibilityPercentage: 0,
        criteriaEvaluation: [{ fieldName: "annualIncome", status: "UNKNOWN" }],
      })),
    ];
    const schemeQuery = {
      select: vi.fn().mockReturnThis(),
      lean: vi.fn().mockResolvedValue([
        {
          _id: "eligible-id",
          title: "Current eligible title",
          category: "Education",
          ministry: "Ministry of Education",
          benefits: ["Interest support"],
          requiredDocuments: ["Income certificate"],
        },
        { _id: "incomplete-id", title: "Incomplete Scheme" },
        { _id: "ineligible-id", title: "Ineligible Scheme" },
        { _id: "no-match-id", title: "No Matched Criteria" },
        ...Array.from({ length: 10 }, (_, index) => ({
          _id: `unknown-${index}`,
          title: `Unknown Scheme ${index}`,
        })),
      ]),
    };
    mocks.ensureCurrentCitizenEligibilityReports.mockResolvedValue(reports);
    mocks.schemeFind.mockReturnValue(schemeQuery);
    mocks.searchSchemeKnowledge.mockResolvedValue([
      { schemeId: "incomplete-id", score: 0.9 },
      { schemeId: "eligible-id", score: 0.7 },
    ]);
    const response = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    };

    await getMyEligibleSchemes(
      { user: { _id: "citizen-id" } },
      response,
      vi.fn()
    );

    const { data } = response.json.mock.calls[0][0];
    expect(response.status).toHaveBeenCalledWith(200);
    expect(data.totalEligible).toBe(1);
    expect(data.totalEligibleSchemes).toBe(1);
    expect(data.totalEvaluated).toBe(14);
    expect(data.totalRecommended).toBe(2);
    expect(data.recommendedCount).toBe(2);
    expect(data.totalProfileRequired).toBe(11);
    expect(data.profileRequired).toBe(11);
    expect(data.eligibleSchemes[0]).toMatchObject({
      title: "Current eligible title",
      schemeTitle: "Current eligible title",
      category: "Education",
      ministry: "Ministry of Education",
      benefits: ["Interest support"],
      // Recalculated from criteriaEvaluation (2 MATCHED / 2 total = 100%)
      // rather than the stale eligibilityPercentage=90 stored in the DB
      profileMatchPercentage: 100,
      matchPercentage: 100,
      eligibilityStatus: "Eligible",
    });
    expect(data.incompleteProfileSchemes).toHaveLength(12);
    expect(data.ineligibleSchemes).toHaveLength(1);
    expect(data.recommendedSchemes.map((scheme) => scheme.scheme)).toEqual([
      "incomplete-id",
      "eligible-id",
    ]);
    expect(data.recommendedSchemes[0]).toMatchObject({
      matchCount: 2,
      matchedCriteria: ["state", "socialCategory"],
      failedCriteria: [],
      recommendationEligible: true,
    });
    expect(data.schemes).toEqual(data.recommendedSchemes);
    expect(data.totalRecommendedSchemes).toBe(2);
    expect(data.allSchemes).toHaveLength(14);
    expect(mocks.searchSchemeKnowledge).toHaveBeenCalledWith(
      expect.stringContaining("age, state, socialCategory"),
      6,
      { schemeIds: ["eligible-id", "incomplete-id"] }
    );
    expect(mocks.schemeFind).toHaveBeenCalledWith({
      _id: { $in: reports.map((report) => report.schemeId) },
      isDeleted: { $ne: true },
      status: "Active",
      isActive: true,
      approvalStatus: "approved",
    });
    expect(schemeQuery.select).toHaveBeenCalledWith(
      "_id title category ministry description benefits requiredDocuments applicationLink"
    );
  });

  it("returns empty groups without querying schemes when there are no reports", async () => {
    mocks.ensureCurrentCitizenEligibilityReports.mockResolvedValue([]);
    const response = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    };

    await getMyEligibleSchemes(
      { user: { _id: "citizen-id" } },
      response,
      vi.fn()
    );

    expect(response.json.mock.calls[0][0].data).toMatchObject({
      totalEligible: 0,
      totalEligibleSchemes: 0,
      totalSchemes: 0,
      totalEvaluated: 0,
      totalRecommended: 0,
      recommendedCount: 0,
      totalProfileRequired: 0,
      profileRequired: 0,
      totalRecommendedSchemes: 0,
      schemes: [],
      recommendedSchemes: [],
      recommendationMessage: "No schemes currently match your profile. Update your profile details to discover relevant government schemes.",
      eligibleSchemes: [],
      incompleteProfileSchemes: [],
      ineligibleSchemes: [],
      allSchemes: [],
      profileRequiredSchemes: [],
    });
    expect(mocks.schemeFind).not.toHaveBeenCalled();
    expect(mocks.searchSchemeKnowledge).not.toHaveBeenCalled();
  });

  it("does not expose reports when their schemes are no longer public", async () => {
    mocks.ensureCurrentCitizenEligibilityReports.mockResolvedValue([{
      scheme: "hidden-scheme",
      finalStatus: "eligible",
      criteriaEvaluation: [
        { fieldName: "age", status: "MATCHED" },
        { fieldName: "state", status: "MATCHED" },
      ],
    }]);
    mocks.schemeFind.mockReturnValue({
      select: vi.fn().mockReturnThis(),
      lean: vi.fn().mockResolvedValue([]),
    });
    const response = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    };

    await getMyEligibleSchemes({ user: { _id: "citizen-id" } }, response, vi.fn());

    const { data } = response.json.mock.calls[0][0];
    expect(data.schemes).toEqual([]);
    expect(data.allSchemes).toEqual([]);
    expect(data.recommendationMessage).toContain("No schemes currently match");
    expect(mocks.schemeFind).toHaveBeenCalledWith({
      _id: { $in: ["hidden-scheme"] },
      isDeleted: { $ne: true },
      status: "Active",
      isActive: true,
      approvalStatus: "approved",
    });
    expect(mocks.searchSchemeKnowledge).not.toHaveBeenCalled();
  });
});
