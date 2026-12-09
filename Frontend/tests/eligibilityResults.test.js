import { describe, expect, it } from "vitest";
import { mapSchemesForDisplay } from "../src/utils/eligibilityResults";
import { eligibilityStatusVariant } from "../src/utils/eligibilityDisplay";

// Real response shapes produced by the backend eligibility controller
// (GET /api/v1/eligibility/my-schemes and GET /api/v1/eligibility/:schemeId).

const matchedCriterion = (fieldName, explanation) => ({
  fieldName,
  status: "MATCHED",
  mandatory: true,
  actualValue: "sample",
  requiredValue: "sample",
  explanation,
});

const failedCriterion = (fieldName, explanation) => ({
  fieldName,
  status: "FAILED",
  mandatory: true,
  actualValue: "sample",
  requiredValue: "other",
  explanation,
});

const unknownCriterion = (fieldName, explanation) => ({
  fieldName,
  status: "UNKNOWN",
  mandatory: true,
  actualValue: null,
  requiredValue: "sample",
  explanation,
});

describe("mapSchemesForDisplay against real API response examples", () => {
  it("separates matched, failed, and unknown criteria and uses the backend percentage", () => {
    const resData = {
      eligibleSchemes: [],
      incompleteProfileSchemes: [
        {
          schemeId: "507f1f77bcf86cd799439011",
          scheme: "507f1f77bcf86cd799439011",
          title: "PM Kisan",
          profileMatchPercentage: 50,
          eligibilityStatus: "Semi-Eligible",
          finalStatus: "semi_eligible",
          notEvaluated: false,
          benefits: ["₹6,000 per year"],
          criteriaEvaluation: [
            matchedCriterion("state", "State matches the scheme criteria"),
            matchedCriterion("annualIncome", "Annual income is within the scheme limits"),
            failedCriterion("occupation", "Occupation does not match the scheme criteria"),
            unknownCriterion("age", "Date of birth is missing or conflicting"),
          ],
        },
      ],
      ineligibleSchemes: [],
    };

    const [scheme] = mapSchemesForDisplay(resData);

    expect(scheme.match).toBe(50);
    expect(scheme.notEvaluated).toBe(false);
    expect(scheme.matchedCriteria).toHaveLength(2);
    expect(scheme.failedCriteria).toHaveLength(1);
    expect(scheme.missingCriteria).toHaveLength(1);
    expect(scheme.status).toBe("Semi-Eligible");
  });

  it("shows Not Evaluated and never 100% for a scheme with no applicable criteria", () => {
    const resData = {
      ineligibleSchemes: [
        {
          schemeId: "507f1f77bcf86cd799439012",
          scheme: "507f1f77bcf86cd799439012",
          title: "Zero-criteria scheme",
          profileMatchPercentage: 0,
          eligibilityStatus: "Not Evaluated",
          finalStatus: "not_eligible",
          notEvaluated: true,
          benefits: [],
          criteriaEvaluation: [],
        },
      ],
    };

    const [scheme] = mapSchemesForDisplay(resData);

    expect(scheme.notEvaluated).toBe(true);
    expect(scheme.match).toBe(null);
    expect(scheme.status).toBe("Not Evaluated");
  });

  it("surfaces a missing percentage as null instead of a fake 100%", () => {
    const resData = {
      eligibleSchemes: [
        {
          schemeId: "507f1f77bcf86cd799439013",
          scheme: "507f1f77bcf86cd799439013",
          title: "Legacy scheme without percentage",
          eligibilityStatus: "Eligible",
          benefits: [],
          criteriaEvaluation: [matchedCriterion("state", "State matches")],
        },
      ],
    };

    const [scheme] = mapSchemesForDisplay(resData);

    expect(scheme.match).toBe(null);
    expect(scheme.notEvaluated).toBe(false);
  });

  it("renders an empty result set without fabricating schemes", () => {
    expect(mapSchemesForDisplay({})).toEqual([]);
    expect(mapSchemesForDisplay(null)).toEqual([]);
    expect(mapSchemesForDisplay({ eligibleSchemes: [], incompleteProfileSchemes: [], ineligibleSchemes: [] })).toEqual([]);
  });

  it("keeps API failure data out of results — no fake 100% on error payloads", () => {
    // A 500 response body (message only) must map to zero displayed schemes.
    const [scheme] = mapSchemesForDisplay({ message: "Internal server error" });

    expect(scheme).toBeUndefined();
  });

  it("reads the new semiEligibleSchemes group and Not Evaluated group", () => {
    const resData = {
      eligibleSchemes: [
        {
          schemeId: "507f1f77bcf86cd799439021",
          scheme: "507f1f77bcf86cd799439021",
          title: "Fully Matched Scheme",
          profileMatchPercentage: 100,
          eligibilityStatus: "Eligible",
          finalStatus: "eligible",
          notEvaluated: false,
          criteriaEvaluation: [
            matchedCriterion("age", "Age is within the scheme limits"),
            matchedCriterion("state", "State matches the scheme criteria"),
          ],
        },
      ],
      semiEligibleSchemes: [
        {
          schemeId: "507f1f77bcf86cd799439022",
          scheme: "507f1f77bcf86cd799439022",
          title: "Semi Scheme",
          profileMatchPercentage: 50,
          eligibilityStatus: "Semi-Eligible",
          finalStatus: "semi_eligible",
          notEvaluated: false,
          criteriaEvaluation: [
            matchedCriterion("age", "Age is within the scheme limits"),
            unknownCriterion("occupation", "Occupation is missing or conflicting"),
          ],
        },
      ],
      ineligibleSchemes: [
        {
          schemeId: "507f1f77bcf86cd799439023",
          scheme: "507f1f77bcf86cd799439023",
          title: "Failed Scheme",
          profileMatchPercentage: 75,
          eligibilityStatus: "Not Eligible",
          finalStatus: "not_eligible",
          notEvaluated: false,
          criteriaEvaluation: [
            matchedCriterion("age", "Age is within the scheme limits"),
            matchedCriterion("state", "State matches the scheme criteria"),
            matchedCriterion("annualIncome", "Annual income is within the scheme limits"),
            failedCriterion("occupation", "Occupation does not match the scheme criteria"),
          ],
        },
      ],
      notEvaluatedSchemes: [
        {
          schemeId: "507f1f77bcf86cd799439024",
          scheme: "507f1f77bcf86cd799439024",
          title: "Empty Scheme",
          profileMatchPercentage: 0,
          eligibilityStatus: "Not Evaluated",
          finalStatus: "not_evaluated",
          notEvaluated: true,
          criteriaEvaluation: [],
        },
      ],
    };

    const mapped = mapSchemesForDisplay(resData);
    expect(mapped).toHaveLength(4);

    const [eligible, semi, notEligible, notEvaluated] = mapped;

    // Eligible – 100%
    expect(eligible.match).toBe(100);
    expect(eligibilityStatusVariant(eligible.status).key).toBe("eligible");

    // Semi-Eligible – 50%, never 100%
    expect(semi.match).toBe(50);
    expect(semi.match).toBeLessThan(100);
    expect(semi.matchedCriteria).toHaveLength(1);
    expect(semi.missingCriteria).toHaveLength(1);
    expect(eligibilityStatusVariant("Semi-Eligible").key).toBe("semi");

    // Not Eligible – 75%, never 100%
    expect(notEligible.match).toBe(75);
    expect(notEligible.match).toBeLessThan(100);
    expect(notEligible.failedCriteria).toHaveLength(1);
    expect(eligibilityStatusVariant("Not Eligible").key).toBe("notEligible");

    // Not Evaluated – no percentage
    expect(notEvaluated.match).toBe(null);
    expect(notEvaluated.status).toBe("Not Evaluated");
    expect(eligibilityStatusVariant("Not Evaluated").key).toBe("notEvaluated");
  });

  it("maps status labels to green / amber / red / neutral variants", () => {
    expect(eligibilityStatusVariant("Eligible").key).toBe("eligible");
    expect(eligibilityStatusVariant("semi_eligible").key).toBe("semi");
    expect(eligibilityStatusVariant("not_eligible").key).toBe("notEligible");
    expect(eligibilityStatusVariant(undefined).key).toBe("notEvaluated");
    // Never map a non-eligible status to the green variant
    expect(eligibilityStatusVariant("Semi-Eligible").key).not.toBe("eligible");
    expect(eligibilityStatusVariant("Not Eligible").key).not.toBe("eligible");
  });
});
