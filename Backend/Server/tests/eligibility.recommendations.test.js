import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  userFindById: vi.fn(),
  citizenDocumentFind: vi.fn(),
  schemeFind: vi.fn(),
  schemeExists: vi.fn(),
  reportUpsert: vi.fn(),
  reportFind: vi.fn(),
  searchSchemeKnowledge: vi.fn(),
  getOpenAIClient: vi.fn(),
  completionCreate: vi.fn(),
}));

vi.mock("../src/modules/user/user.model.js", () => ({
  User: {
    findById: (...args) => mocks.userFindById(...args),
    find: vi.fn(),
  },
}));

vi.mock("../src/modules/user/citizenDocument.model.js", () => ({
  CitizenDocument: {
    find: (...args) => mocks.citizenDocumentFind(...args),
  },
}));

vi.mock("../src/modules/scheme/scheme.model.js", () => ({
  default: {
    find: (...args) => mocks.schemeFind(...args),
    exists: (...args) => mocks.schemeExists(...args),
  },
}));

vi.mock("../src/modules/scheme/scheme.visibility.js", () => ({
  withPublicSchemeVisibility: (query) => query,
}));

vi.mock("../src/modules/eligibility/eligibilityReport.model.js", () => ({
  EligibilityReport: {
    findOneAndUpdate: (...args) => mocks.reportUpsert(...args),
    find: (...args) => mocks.reportFind(...args),
  },
}));

vi.mock("../src/modules/ai/rag.service.js", () => ({
  searchSchemeKnowledge: (...args) => mocks.searchSchemeKnowledge(...args),
}));

vi.mock("../src/config/openai.js", () => ({
  getOpenAIClient: (...args) => mocks.getOpenAIClient(...args),
}));

import {
  recalculateCitizenEligibility,
  ensureCurrentCitizenEligibilityReports,
} from "../src/modules/eligibility/matching.service.js";

const queryResult = (result) => {
  const query = Promise.resolve(result);
  query.select = () => query;
  query.sort = () => query;
  return query;
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.userFindById.mockResolvedValue({ _id: "citizen-id", profile: {} });
  mocks.citizenDocumentFind.mockReturnValue({
    select: vi.fn().mockResolvedValue([]),
  });
  const scheme = {
    _id: "scheme-id",
    title: "Test Scheme",
    updatedAt: new Date("2026-01-01"),
    eligibility: {},
    requiredDocuments: [],
    officialSources: [],
  };
  mocks.schemeFind.mockImplementation(() => queryResult([scheme]));
  mocks.schemeExists.mockResolvedValue(true);
  mocks.searchSchemeKnowledge.mockResolvedValue([]);
  mocks.reportUpsert.mockResolvedValue({ _id: "report-id" });
  mocks.reportFind.mockImplementation(() => queryResult([]));
});

describe("recommendation report generation", () => {
  it("returns deterministic reports without invoking Groq when no scheme context is indexed", async () => {
    const reports = await recalculateCitizenEligibility("citizen-id");

    expect(reports).toEqual([{ _id: "report-id" }]);
    expect(mocks.reportUpsert).toHaveBeenCalledWith(
      { citizen: "citizen-id", scheme: "scheme-id" },
      {
        $set: expect.objectContaining({
          eligibilityStatus: "NOT_EVALUATED",
          coveragePercentage: 0,
          aiExplanation: expect.stringContaining("No indexed scheme context"),
        })
      },
      { returnDocument: "after", upsert: true, setDefaultsOnInsert: true }
    );
    expect(mocks.getOpenAIClient).not.toHaveBeenCalled();
  });

  it("passes the exact scheme ID to scoped retrieval", async () => {
    await recalculateCitizenEligibility("citizen-id");

    expect(mocks.searchSchemeKnowledge).toHaveBeenCalledWith(
      "Test Scheme eligibility benefits application documents",
      4,
      { schemeId: "scheme-id" }
    );
  });

  it("recalculates schemes missing reports even when the citizen already has other reports", async () => {
    const existingScheme = { _id: "existing-scheme", updatedAt: new Date("2026-01-01") };
    const newScheme = {
      _id: "new-scheme",
      title: "Newly Approved Scheme",
      updatedAt: new Date("2026-02-01"),
      eligibility: {},
      requiredDocuments: [],
      officialSources: [],
    };
    mocks.schemeFind.mockImplementation((filter) =>
      queryResult(filter._id ? [newScheme] : [existingScheme, newScheme])
    );
    mocks.reportFind
      .mockImplementationOnce(() => queryResult([
        {
          scheme: "existing-scheme",
          updatedAt: new Date("2026-01-02"),
          finalStatus: "eligible",
          eligibilityPercentage: 100,
        },
      ]))
      .mockImplementationOnce(() => queryResult([
        { _id: "existing-report", scheme: "existing-scheme" },
      ]));

    await ensureCurrentCitizenEligibilityReports("citizen-id");

    expect(mocks.schemeFind).toHaveBeenNthCalledWith(2, {
      isDeleted: false,
      status: "Active",
      isActive: true,
      approvalStatus: "approved",
      _id: { $in: ["new-scheme"] },
    });
    expect(mocks.reportUpsert).toHaveBeenCalledWith(
      { citizen: "citizen-id", scheme: "new-scheme" },
      expect.any(Object),
      expect.any(Object)
    );
  });

  it("recalculates recommendations after the citizen profile is updated", async () => {
    const reportUpdatedAt = new Date(Date.now() - 60_000);
    const scheme = {
      _id: "scheme-id",
      title: "State and Age Scheme",
      updatedAt: new Date(reportUpdatedAt.getTime() - 60_000),
      eligibility: { minAge: 18, maxAge: 35, states: ["Uttar Pradesh"] },
      requiredDocuments: [],
      officialSources: [],
    };
    mocks.userFindById.mockResolvedValue({
      _id: "citizen-id",
      updatedAt: new Date(),
      profile: {
        dateOfBirth: new Date("2000-01-01"),
        state: "Uttar Pradesh",
      },
    });
    mocks.schemeFind.mockImplementation(() => queryResult([scheme]));
    mocks.reportFind
      .mockImplementationOnce(() => queryResult([{
        scheme: "scheme-id",
        updatedAt: reportUpdatedAt,
        finalStatus: "eligible",
        eligibilityPercentage: 100,
      }]))
      .mockImplementationOnce(() => queryResult([]));

    await ensureCurrentCitizenEligibilityReports("citizen-id");

    expect(mocks.userFindById).toHaveBeenCalledWith("citizen-id", "updatedAt");
    expect(mocks.reportUpsert).toHaveBeenCalledWith(
      { citizen: "citizen-id", scheme: "scheme-id" },
      {
        $set: expect.objectContaining({
          criteriaEvaluation: expect.arrayContaining([
            expect.objectContaining({ fieldName: "age", status: "MATCHED" }),
            expect.objectContaining({ fieldName: "state", status: "MATCHED" }),
          ]),
        })
      },
      expect.any(Object)
    );
  });

  it("returns a deterministic criteria percentage and semi-eligible status when documents are missing", async () => {
    const scheme = {
      _id: "scheme-id",
      title: "Income Support",
      updatedAt: new Date("2026-01-01"),
      eligibility: { minAge: 18, maxAge: 60 },
      requiredDocuments: ["Income Certificate"],
      officialSources: [],
    };
    mocks.userFindById.mockResolvedValue({
      _id: "citizen-id",
      profile: { dateOfBirth: new Date("1990-01-01") },
    });
    mocks.schemeFind.mockImplementation(() => queryResult([scheme]));

    await recalculateCitizenEligibility("citizen-id");

    // Age MATCHED (1), missing Income Certificate modeled as UNKNOWN criterion
    // → 1/2 = 50%, SEMI-ELIGIBLE — never 100%.
    expect(mocks.reportUpsert).toHaveBeenCalledWith(
      { citizen: "citizen-id", scheme: "scheme-id" },
      {
        $set: expect.objectContaining({
          eligibilityStatus: "SEMI_ELIGIBLE",
          finalStatus: "semi_eligible",
          eligibilityPercentage: 50,
          coveragePercentage: 50,
          calculationBreakdown: expect.objectContaining({ numerator: 1, denominator: 2 }),
          missingDocuments: [expect.objectContaining({ documentType: "INCOME_CERTIFICATE" })],
          coverageExplanation: expect.stringContaining("not a probability"),
        })
      },
      expect.any(Object)
    );
  });

  it("marks missing facts as semi-eligible and does not count OCR-only facts as verified", async () => {
    const scheme = {
      _id: "scheme-id",
      title: "Age-Based Scheme",
      updatedAt: new Date("2026-01-01"),
      eligibility: { minAge: 18 },
      requiredDocuments: [],
      officialSources: [],
    };
    mocks.citizenDocumentFind.mockReturnValue({
      select: vi.fn().mockResolvedValue([{
        facts: [{
          fieldName: "dateOfBirth",
          value: "1990-01-01",
          verificationStatus: "OCR_EXTRACTED",
        }],
      }]),
    });
    mocks.schemeFind.mockImplementation(() => queryResult([scheme]));

    await recalculateCitizenEligibility("citizen-id");

    expect(mocks.reportUpsert).toHaveBeenCalledWith(
      { citizen: "citizen-id", scheme: "scheme-id" },
      {
        $set: expect.objectContaining({
          eligibilityStatus: "SEMI_ELIGIBLE",
          finalStatus: "semi_eligible",
          missingInformation: [expect.objectContaining({ fieldName: "age", status: "UNKNOWN" })],
        })
      },
      expect.any(Object)
    );
  });

  it("recalculates a report when a required citizen document expires after the prior report", async () => {
    const reportUpdatedAt = new Date(Date.now() - 60_000);
    const scheme = {
      _id: "scheme-id",
      title: "Income Support",
      updatedAt: new Date(reportUpdatedAt.getTime() - 60_000),
      // No eligibility criteria — scheme is not_eligible regardless of document gaps
      eligibility: {},
      requiredDocuments: ["Income Certificate"],
      officialSources: [],
    };
    mocks.schemeFind.mockImplementation(() => queryResult([scheme]));
    mocks.reportFind
      .mockImplementationOnce(() => queryResult([{
        scheme: "scheme-id",
        updatedAt: reportUpdatedAt,
        finalStatus: "eligible",
        eligibilityPercentage: 100,
      }]))
      .mockImplementationOnce(() => queryResult([{ scheme: "scheme-id" }]));
    mocks.citizenDocumentFind.mockReturnValue({
      select: vi.fn().mockResolvedValue([{
        documentType: "INCOME_CERTIFICATE",
        status: "completed",
        expiresAt: new Date(Date.now() - 1_000),
        updatedAt: new Date(reportUpdatedAt.getTime() - 30_000),
      }]),
    });

    await ensureCurrentCitizenEligibilityReports("citizen-id");

    // Staleness detection must trigger recalculation; the expired document is
    // the only applicable criterion, so the scheme is semi_eligible.
    expect(mocks.reportUpsert).toHaveBeenCalledWith(
      { citizen: "citizen-id", scheme: "scheme-id" },
      {
        $set: expect.objectContaining({
          finalStatus: "semi_eligible",
          expiredDocuments: [expect.objectContaining({ documentType: "INCOME_CERTIFICATE" })],
        })
      },
      expect.any(Object)
    );
  });

  it("recalculates a report when a document previously listed as available is deleted", async () => {
    const reportUpdatedAt = new Date(Date.now() - 60_000);
    const scheme = {
      _id: "scheme-id",
      title: "Income Support",
      updatedAt: new Date(reportUpdatedAt.getTime() - 60_000),
      // No eligibility criteria — the missing document is the only applicable
      // criterion, so the scheme is semi_eligible (unverified condition)
      eligibility: {},
      requiredDocuments: ["Income Certificate"],
      officialSources: [],
    };
    mocks.schemeFind.mockImplementation(() => queryResult([scheme]));
    mocks.reportFind
      .mockImplementationOnce(() => queryResult([{
        scheme: "scheme-id",
        updatedAt: reportUpdatedAt,
        finalStatus: "eligible",
        eligibilityPercentage: 100,
        availableDocuments: [{ documentId: "deleted-document" }],
      }]))
      .mockImplementationOnce(() => queryResult([{ scheme: "scheme-id" }]));
    mocks.citizenDocumentFind.mockReturnValue({
      select: vi.fn().mockResolvedValue([]),
    });

    await ensureCurrentCitizenEligibilityReports("citizen-id");

    expect(mocks.reportUpsert).toHaveBeenCalledWith(
      { citizen: "citizen-id", scheme: "scheme-id" },
      {
        $set: expect.objectContaining({
          finalStatus: "semi_eligible",
          missingDocuments: [expect.objectContaining({ documentType: "INCOME_CERTIFICATE" })],
        })
      },
      expect.any(Object)
    );
  });

  it("keeps deterministic results when Qdrant retrieval is unavailable", async () => {
    mocks.searchSchemeKnowledge.mockRejectedValue(new Error("Qdrant unavailable"));

    await recalculateCitizenEligibility("citizen-id");

    expect(mocks.reportUpsert).toHaveBeenCalledWith(
      { citizen: "citizen-id", scheme: "scheme-id" },
      {
        $set: expect.objectContaining({
          // Zero-criteria scheme with no required documents is NOT_EVALUATED
          eligibilityStatus: "NOT_EVALUATED",
          finalStatus: "not_evaluated",
          aiExplanation: expect.stringContaining("temporarily unavailable"),
        })
      },
      expect.any(Object)
    );
  });
});
