import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  userFindById: vi.fn(),
  citizenDocumentFind: vi.fn(),
  schemeFind: vi.fn(),
  reportUpsert: vi.fn(),
  searchSchemeKnowledge: vi.fn(),
  getOpenAIClient: vi.fn(),
}));

vi.mock("../src/modules/user/user.model.js", () => ({
  User: { findById: (...args) => mocks.userFindById(...args), find: vi.fn() },
}));

vi.mock("../src/modules/user/citizenDocument.model.js", () => ({
  CitizenDocument: { find: (...args) => mocks.citizenDocumentFind(...args) },
}));

vi.mock("../src/modules/scheme/scheme.model.js", () => ({
  default: { find: (...args) => mocks.schemeFind(...args), exists: vi.fn() },
}));

vi.mock("../src/modules/scheme/scheme.visibility.js", () => ({
  withPublicSchemeVisibility: (query) => query,
}));

vi.mock("../src/modules/eligibility/eligibilityReport.model.js", () => ({
  EligibilityReport: { findOneAndUpdate: (...args) => mocks.reportUpsert(...args), find: vi.fn() },
}));

vi.mock("../src/modules/ai/rag.service.js", () => ({
  searchSchemeKnowledge: (...args) => mocks.searchSchemeKnowledge(...args),
}));

vi.mock("../src/config/openai.js", () => ({
  getOpenAIClient: (...args) => mocks.getOpenAIClient(...args),
}));

import { recalculateCitizenEligibility } from "../src/modules/eligibility/matching.service.js";

const queryResult = (result) => {
  const query = Promise.resolve(result);
  query.select = () => query;
  return query;
};

const schemeWith = (eligibility, requiredDocuments = []) => ({
  _id: "scheme-id",
  title: "Status Scheme",
  updatedAt: new Date("2026-01-01"),
  eligibility,
  requiredDocuments,
  officialSources: [],
});

const completeProfile = {
  dateOfBirth: new Date("1995-06-15"), // age 30
  state: "Uttar Pradesh",
  occupation: "Farmer",
  annualIncome: 100000,
  socialCategory: "SC",
  gender: "Female",
};

const lastUpsert = () => {
  expect(mocks.reportUpsert).toHaveBeenCalled();
  const [, payload] = mocks.reportUpsert.mock.calls[0];
  return payload.$set;
};

const schemeWithAgeStateOccupation = () =>
  schemeWith({ minAge: 18, maxAge: 60, states: ["Uttar Pradesh"], occupations: ["Farmer"] });

describe("three-status eligibility model (ELIGIBLE / SEMI-ELIGIBLE / NOT ELIGIBLE / NOT EVALUATED)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.userFindById.mockResolvedValue({ _id: "citizen-id", profile: { ...completeProfile } });
    mocks.citizenDocumentFind.mockReturnValue({ select: vi.fn().mockResolvedValue([]) });
    mocks.searchSchemeKnowledge.mockResolvedValue([]);
    mocks.reportUpsert.mockResolvedValue({ _id: "report-id" });
  });

  it("all applicable criteria matched and documents complete → ELIGIBLE at exactly 100%", async () => {
    mocks.schemeFind.mockImplementation(() =>
      queryResult([schemeWith({ minAge: 18, maxAge: 60, states: ["Uttar Pradesh"] })])
    );

    await recalculateCitizenEligibility("citizen-id");

    const report = lastUpsert();
    expect(report.eligibilityStatus).toBe("ELIGIBLE");
    expect(report.finalStatus).toBe("eligible");
    expect(report.coveragePercentage).toBe(100);
    expect(report.calculationBreakdown).toMatchObject({ numerator: 2, denominator: 2, matched: 2, failed: 0, unknown: 0 });
  });

  it("some matched and mandatory information missing → SEMI-ELIGIBLE below 100%", async () => {
    // Income and occupation are not in the profile → UNKNOWN
    const { annualIncome, occupation, ...partial } = completeProfile;
    mocks.userFindById.mockResolvedValue({ _id: "citizen-id", profile: partial });
    mocks.schemeFind.mockImplementation(() =>
      queryResult([schemeWith({
        minAge: 18,
        maxAge: 60,
        states: ["Uttar Pradesh"],
        maxIncome: 200000,
        occupations: ["Farmer"],
      })])
    );

    await recalculateCitizenEligibility("citizen-id");

    const report = lastUpsert();
    // Age + state MATCH, income + occupation UNKNOWN → 2/4 = 50%
    expect(report.eligibilityStatus).toBe("SEMI_ELIGIBLE");
    expect(report.finalStatus).toBe("semi_eligible");
    expect(report.coveragePercentage).toBe(50);
    expect(report.coveragePercentage).toBeLessThan(100);
    expect(report.calculationBreakdown).toMatchObject({ numerator: 2, denominator: 4, unknown: 2 });
  });

  it("one mandatory criterion failed → NOT ELIGIBLE below 100%, never eligible", async () => {
    // Complete profile, but wrong occupation for the scheme
    mocks.userFindById.mockResolvedValue({
      _id: "citizen-id",
      profile: { ...completeProfile, occupation: "Student" },
    });
    mocks.schemeFind.mockImplementation(() => queryResult([schemeWithAgeStateOccupation()]));

    await recalculateCitizenEligibility("citizen-id");

    const report = lastUpsert();
    // Age + state MATCH, occupation FAIL → 2/3 = 67%
    expect(report.eligibilityStatus).toBe("NOT_ELIGIBLE");
    expect(report.finalStatus).toBe("not_eligible");
    expect(report.coveragePercentage).toBe(67);
    expect(report.coveragePercentage).toBeLessThan(100);
    expect(report.ineligibleCriteria.length).toBe(1);
    expect(report.ineligibleCriteria[0].fieldName).toBe("occupation");
  });

  it("all applicable criteria missing → SEMI-ELIGIBLE at 0%, never 100%", async () => {
    mocks.userFindById.mockResolvedValue({ _id: "citizen-id", profile: {} });
    mocks.schemeFind.mockImplementation(() =>
      queryResult([schemeWith({ minAge: 18, maxAge: 60, states: ["Uttar Pradesh"] })])
    );

    await recalculateCitizenEligibility("citizen-id");

    const report = lastUpsert();
    expect(report.eligibilityStatus).toBe("SEMI_ELIGIBLE");
    expect(report.finalStatus).toBe("semi_eligible");
    expect(report.coveragePercentage).toBe(0);
    expect(report.calculationBreakdown).toMatchObject({ numerator: 0, denominator: 2, unknown: 2 });
  });

  it("no applicable criteria and no required documents → NOT EVALUATED, never 100%", async () => {
    mocks.schemeFind.mockImplementation(() => queryResult([schemeWith({})]));

    await recalculateCitizenEligibility("citizen-id");

    const report = lastUpsert();
    expect(report.eligibilityStatus).toBe("NOT_EVALUATED");
    expect(report.finalStatus).toBe("not_evaluated");
    expect(report.coveragePercentage).toBe(0);
    expect(report.calculationBreakdown).toMatchObject({ numerator: 0, denominator: 0 });
  });

  it("100% complete profile that fails a scheme criterion → NOT ELIGIBLE", async () => {
    // Every profile field is filled, but the citizen is outside the age range
    mocks.userFindById.mockResolvedValue({
      _id: "citizen-id",
      profile: { ...completeProfile, dateOfBirth: new Date("1950-01-01") },
    });
    mocks.schemeFind.mockImplementation(() => queryResult([schemeWithAgeStateOccupation()]));

    await recalculateCitizenEligibility("citizen-id");

    const report = lastUpsert();
    expect(report.eligibilityStatus).toBe("NOT_ELIGIBLE");
    expect(report.finalStatus).toBe("not_eligible");
    expect(report.coveragePercentage).toBeLessThan(100);
  });

  it("pending required documents are UNKNOWN criteria → SEMI-ELIGIBLE below 100%", async () => {
    mocks.schemeFind.mockImplementation(() =>
      queryResult([schemeWith({ minAge: 18, maxAge: 60 }, ["Income Certificate"])])
    );

    await recalculateCitizenEligibility("citizen-id");

    const report = lastUpsert();
    // Age MATCHED, missing document UNKNOWN → 1/2 = 50%
    expect(report.eligibilityStatus).toBe("SEMI_ELIGIBLE");
    expect(report.finalStatus).toBe("semi_eligible");
    expect(report.coveragePercentage).toBe(50);
    expect(report.missingDocuments.length).toBe(1);
  });

  it("the same citizen and scheme always produce the same result (listing vs detail)", async () => {
    mocks.schemeFind.mockImplementation(() => queryResult([schemeWithAgeStateOccupation()]));

    await recalculateCitizenEligibility("citizen-id");
    const first = { ...lastUpsert() };
    vi.clearAllMocks();
    mocks.userFindById.mockResolvedValue({ _id: "citizen-id", profile: { ...completeProfile } });
    mocks.citizenDocumentFind.mockReturnValue({ select: vi.fn().mockResolvedValue([]) });
    mocks.searchSchemeKnowledge.mockResolvedValue([]);
    mocks.schemeFind.mockImplementation(() => queryResult([schemeWithAgeStateOccupation()]));
    mocks.reportUpsert.mockResolvedValue({ _id: "report-id" });

    await recalculateCitizenEligibility("citizen-id");
    const second = lastUpsert();

    expect(second.finalStatus).toBe(first.finalStatus);
    expect(second.coveragePercentage).toBe(first.coveragePercentage);
    expect(second.calculationBreakdown).toEqual(first.calculationBreakdown);
  });
});
