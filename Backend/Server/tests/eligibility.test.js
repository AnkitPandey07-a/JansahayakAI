import { describe, it, expect } from "vitest";
import { checkSchemeEligibility } from "../src/modules/eligibility/eligibility.service.js";

describe("Deterministic Eligibility Engine", () => {
  const sampleScheme = {
    title: "PM Kisan Samman",
    eligibility: {
      minAge: 18,
      maxAge: 100,
      minIncome: 0,
      maxIncome: 250000,
      gender: "Any",
      socialCategories: ["Any"],
      occupations: ["Farmer"],
      states: ["Any"],
      disabilityRequired: false,
      maritalStatus: "Any",
    },
  };

  it("should mark user as eligible when all profile conditions match", () => {
    const eligibleUser = {
      profile: {
        dateOfBirth: new Date("1995-01-01"),
        annualIncome: 120000,
        gender: "Male",
        socialCategory: "OBC",
        occupation: "Farmer",
        state: "Punjab",
        hasDisability: false,
        maritalStatus: "Married",
      },
    };

    const result = checkSchemeEligibility(eligibleUser, sampleScheme);
    expect(result.eligible).toBe(true);
    expect(result.reasons.length).toBe(0);
  });

  it("should mark user as ineligible when occupation condition fails", () => {
    const ineligibleUser = {
      profile: {
        dateOfBirth: new Date("1995-01-01"),
        annualIncome: 120000,
        gender: "Male",
        socialCategory: "OBC",
        occupation: "Software Engineer",
        state: "Punjab",
        hasDisability: false,
        maritalStatus: "Single",
      },
    };

    const result = checkSchemeEligibility(ineligibleUser, sampleScheme);
    expect(result.eligible).toBe(false);
    expect(result.reasons).toContain("Occupation Software Engineer is not eligible");
  });

  it("should mark user as ineligible when income exceeds maximum limit", () => {
    const richFarmer = {
      profile: {
        dateOfBirth: new Date("1990-01-01"),
        annualIncome: 500000,
        gender: "Female",
        socialCategory: "General",
        occupation: "Farmer",
        state: "Haryana",
        hasDisability: false,
        maritalStatus: "Married",
      },
    };

    const result = checkSchemeEligibility(richFarmer, sampleScheme);
    expect(result.eligible).toBe(false);
    expect(result.reasons).toContain("Maximum annual income allowed is ₹250000");
  });

  it("should categorize scheme as Incomplete Profile when required field is missing without failing any criteria", () => {
    const incompleteUser = {
      profile: {
        dateOfBirth: null, // missing
        annualIncome: 120000,
        gender: "Male",
        socialCategory: "OBC",
        occupation: "Farmer",
        state: "Punjab",
        hasDisability: false,
        maritalStatus: "Married",
      },
    };

    const result = checkSchemeEligibility(incompleteUser, sampleScheme);
    expect(result.eligible).toBe(false);
    expect(result.status).toBe("Incomplete Profile");
    expect(result.missingFields).toContain("Date of Birth");
    expect(result.reasons.length).toBe(0);
  });

  it("should categorize scheme as Ineligible when condition fails even if another field is missing", () => {
    const ineligibleAndIncompleteUser = {
      profile: {
        dateOfBirth: null, // missing
        annualIncome: 600000, // exceeds 250000
        occupation: "Software Engineer", // not Farmer
      },
    };

    const result = checkSchemeEligibility(ineligibleAndIncompleteUser, sampleScheme);
    expect(result.eligible).toBe(false);
    expect(result.status).toBe("Ineligible");
    expect(result.reasons.length).toBeGreaterThan(0);
    expect(result.missingFields).toContain("Date of Birth");
  });

  it("should not treat zero active criteria as 100% profile match", () => {
    const emptyScheme = {
      title: "Universal Awareness Scheme",
      eligibility: {},
    };
    const user = {
      profile: {
        dateOfBirth: new Date("1995-01-01"),
        annualIncome: 50000,
      },
    };

    const result = checkSchemeEligibility(user, emptyScheme);
    expect(result.matchPercentage).toBe(0);
    expect(result.criteriaEvaluation.totalCriteria).toBe(0);
  });

  it("should test gender criteria: eligible for match, ineligible for mismatch, incomplete if missing", () => {
    const womenScheme = {
      title: "Women Empowerment Scheme",
      eligibility: { gender: "Female" },
    };

    const femaleUser = { profile: { gender: "Female" } };
    const maleUser = { profile: { gender: "Male" } };
    const missingUser = { profile: { gender: null } };

    expect(checkSchemeEligibility(femaleUser, womenScheme).eligible).toBe(true);
    expect(checkSchemeEligibility(maleUser, womenScheme).status).toBe("Ineligible");
    expect(checkSchemeEligibility(missingUser, womenScheme).status).toBe("Incomplete Profile");
    expect(checkSchemeEligibility(missingUser, womenScheme).missingFields).toContain("Gender");
  });

  it("should test social category criteria: eligible for match, ineligible for mismatch", () => {
    const scScheme = {
      title: "SC Development Scheme",
      eligibility: { socialCategories: ["SC", "ST"] },
    };

    const scUser = { profile: { socialCategory: "SC" } };
    const generalUser = { profile: { socialCategory: "General" } };
    const emptyUser = { profile: { socialCategory: "" } };

    expect(checkSchemeEligibility(scUser, scScheme).eligible).toBe(true);
    expect(checkSchemeEligibility(generalUser, scScheme).status).toBe("Ineligible");
    expect(checkSchemeEligibility(emptyUser, scScheme).status).toBe("Incomplete Profile");
  });

  it("should test state criteria: eligible for match or All India, ineligible for other state", () => {
    const upScheme = {
      title: "UP Youth Scheme",
      eligibility: { states: ["Uttar Pradesh"] },
    };

    const upUser = { profile: { state: "Uttar Pradesh" } };
    const biharUser = { profile: { state: "Bihar" } };
    const noStateUser = { profile: { state: null } };

    expect(checkSchemeEligibility(upUser, upScheme).eligible).toBe(true);
    expect(checkSchemeEligibility(biharUser, upScheme).status).toBe("Ineligible");
    expect(checkSchemeEligibility(noStateUser, upScheme).status).toBe("Incomplete Profile");
  });

  it("should test disability requirement: eligible when true, ineligible when false", () => {
    const disabilityScheme = {
      title: "Divyangjan Pension Scheme",
      eligibility: { disabilityRequired: true },
    };

    const disabledUser = { profile: { hasDisability: true } };
    const ableUser = { profile: { hasDisability: false } };
    const nullUser = { profile: { hasDisability: null } };

    expect(checkSchemeEligibility(disabledUser, disabilityScheme).eligible).toBe(true);
    expect(checkSchemeEligibility(ableUser, disabilityScheme).status).toBe("Ineligible");
    expect(checkSchemeEligibility(nullUser, disabilityScheme).status).toBe("Incomplete Profile");
  });

  it("should test marital status criteria: eligible for match, ineligible for mismatch", () => {
    const widowScheme = {
      title: "Widow Support Scheme",
      eligibility: { maritalStatus: "Widowed" },
    };

    const widowedUser = { profile: { maritalStatus: "Widowed" } };
    const marriedUser = { profile: { maritalStatus: "Married" } };
    const noMaritalUser = { profile: { maritalStatus: null } };

    expect(checkSchemeEligibility(widowedUser, widowScheme).eligible).toBe(true);
    expect(checkSchemeEligibility(marriedUser, widowScheme).status).toBe("Ineligible");
    expect(checkSchemeEligibility(noMaritalUser, widowScheme).status).toBe("Incomplete Profile");
  });

  it("does not treat missing required profile data as an eligibility match", () => {
    const result = checkSchemeEligibility({ profile: {} }, sampleScheme);

    expect(result.eligible).toBe(false);
    expect(result.status).toBe("Incomplete Profile");
    expect(result.missingFields).toEqual(expect.arrayContaining([
      "Date of Birth",
      "Annual Income",
      "Occupation",
    ]));
  });

  it("reports ineligibility separately when known facts fail despite missing facts", () => {
    const result = checkSchemeEligibility({
      profile: {
        dateOfBirth: new Date("1995-01-01"),
        annualIncome: 120000,
        occupation: "Engineer",
      },
    }, {
      ...sampleScheme,
      eligibility: { ...sampleScheme.eligibility, states: ["Punjab"] },
    });

    expect(result.status).toBe("Ineligible");
    expect(result.reasons).toContain("Occupation Engineer is not eligible");
    expect(result.missingFields.length).toBeGreaterThan(0);
  });

  it("requires a disability answer only when the scheme requires disability", () => {
    const scheme = { eligibility: { disabilityRequired: true } };
    expect(checkSchemeEligibility({ profile: {} }, scheme).status).toBe("Incomplete Profile");
    expect(checkSchemeEligibility({ profile: { hasDisability: false } }, scheme).status).toBe("Ineligible");
  });
});

