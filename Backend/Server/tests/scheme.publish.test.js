import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  findOne: vi.fn(),
  documentsFind: vi.fn(),
  recalculateAllCitizensForScheme: vi.fn(),
  ingestSchemeToVectorDB: vi.fn(),
  eligibilityReportDeleteMany: vi.fn(),
  setImmediate: vi.fn(),
}));

vi.mock("../src/modules/scheme/scheme.model.js", () => ({
  default: {
    findOne: (...args) => mocks.findOne(...args),
  },
}));

vi.mock("../src/modules/ai/document.model.js", () => ({
  DocumentMetadata: {
    find: (...args) => mocks.documentsFind(...args),
  },
}));

vi.mock("../src/modules/eligibility/matching.service.js", () => ({
  recalculateAllCitizensForScheme: (...args) => mocks.recalculateAllCitizensForScheme(...args),
}));

vi.mock("../src/modules/ai/rag.service.js", () => ({
  ingestSchemeToVectorDB: (...args) => mocks.ingestSchemeToVectorDB(...args),
}));

vi.mock("../src/modules/eligibility/eligibilityReport.model.js", () => ({
  EligibilityReport: {
    deleteMany: (...args) => mocks.eligibilityReportDeleteMany(...args),
  },
}));

// Capture setImmediate callbacks so tests can flush them synchronously.
const pendingImmediates = [];
vi.stubGlobal("setImmediate", (fn) => {
  pendingImmediates.push(fn);
  mocks.setImmediate(fn);
});

/** Drain all pending setImmediate callbacks synchronously. */
const flushImmediates = async () => {
  while (pendingImmediates.length) {
    const fn = pendingImmediates.shift();
    await fn();
  }
};

import { reviewScheme, setSchemeApproval } from "../src/modules/scheme/scheme.service.js";

const makeScheme = () => {
  const scheme = {
    _id: "507f1f77bcf86cd799439011",
    isDeleted: false,
    eligibilityReview: { reviewStatus: "reviewed" },
    save: vi.fn().mockResolvedValue(undefined),
  };
  // toObject() mimics Mongoose: returns a plain data object without methods
  scheme.toObject = function () {
    const { save: _save, toObject: _toObject, ...plain } = scheme;
    return plain;
  };
  return scheme;
};

beforeEach(() => {
  vi.clearAllMocks();
  pendingImmediates.length = 0;
  mocks.findOne.mockResolvedValue(makeScheme());
  mocks.documentsFind.mockReturnValue({
    select: vi.fn().mockResolvedValue([]),
  });
  mocks.recalculateAllCitizensForScheme.mockResolvedValue([]);
  mocks.ingestSchemeToVectorDB.mockResolvedValue({ ingestedChunks: 1 });
  mocks.eligibilityReportDeleteMany.mockResolvedValue({ deletedCount: 0 });
});

describe("scheme publishing readiness", () => {
  it("requires reviewed eligibility rules before approval", async () => {
    const scheme = makeScheme();
    scheme.eligibilityReview.reviewStatus = "unreviewed";
    mocks.findOne.mockResolvedValue(scheme);

    await expect(
      setSchemeApproval("507f1f77bcf86cd799439011", "approved", "admin-id")
    ).rejects.toMatchObject({ statusCode: 409 });

    expect(scheme.save).not.toHaveBeenCalled();
    expect(mocks.documentsFind).not.toHaveBeenCalled();
  });

  it("publishes after review even when no PDF ingestion exists", async () => {
    const scheme = makeScheme();
    mocks.findOne.mockResolvedValue(scheme);

    const result = await setSchemeApproval(
      "507f1f77bcf86cd799439011",
      "approved",
      "admin-id"
    );

    expect(result.approvalStatus).toBe("approved");
    expect(result.eligibilityReview.reviewStatus).toBe("approved");
    // RAG ingestion is asynchronous — not called synchronously
    expect(mocks.documentsFind).not.toHaveBeenCalled();
  });

  it("publishes without synchronously recalculating every citizen", async () => {
    const scheme = makeScheme();
    mocks.findOne.mockResolvedValue(scheme);

    const result = await setSchemeApproval(
      "507f1f77bcf86cd799439011",
      "approved",
      "admin-id"
    );

    expect(result.approvalStatus).toBe("approved");
    expect(scheme.eligibilityReview.reviewStatus).toBe("approved");
    expect(mocks.documentsFind).not.toHaveBeenCalled();
    expect(mocks.recalculateAllCitizensForScheme).not.toHaveBeenCalled();
  });

  it("publishes successfully even when RAG ingestion fails", async () => {
    // Business rule: approval MUST NOT depend on embedding, Qdrant, or OpenAI.
    const scheme = makeScheme();
    mocks.findOne.mockResolvedValue(scheme);
    mocks.ingestSchemeToVectorDB.mockRejectedValue(
      new Error("Embedding service error: Valid OPENAI_API_KEY is required")
    );
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => { });

    const result = await setSchemeApproval(
      "507f1f77bcf86cd799439011",
      "approved",
      "admin-id"
    );

    // Approval and save MUST have completed before RAG is attempted
    expect(result.approvalStatus).toBe("approved");
    expect(result.eligibilityReview.reviewStatus).toBe("approved");
    expect(scheme.save).toHaveBeenCalledTimes(1);

    // Flush the async RAG call and confirm it fails gracefully
    await flushImmediates();
    expect(mocks.ingestSchemeToVectorDB).toHaveBeenCalledTimes(1);
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining("RAG ingestion for scheme")
    );
  });

  it("publishes successfully when Qdrant is unavailable", async () => {
    const scheme = makeScheme();
    mocks.findOne.mockResolvedValue(scheme);
    mocks.ingestSchemeToVectorDB.mockRejectedValue(new Error("Qdrant unavailable"));
    vi.spyOn(console, "warn").mockImplementation(() => { });

    const result = await setSchemeApproval(
      "507f1f77bcf86cd799439011",
      "approved",
      "admin-id"
    );

    expect(result.approvalStatus).toBe("approved");
    expect(scheme.save).toHaveBeenCalledTimes(1);

    // RAG failure does NOT revert publication
    await flushImmediates();
    expect(result.approvalStatus).toBe("approved");
  });

  it("saves the scheme before scheduling RAG ingestion", async () => {
    const callOrder = [];
    const scheme = makeScheme();
    scheme.save = vi.fn().mockImplementation(async () => {
      callOrder.push("save");
    });
    mocks.findOne.mockResolvedValue(scheme);
    mocks.ingestSchemeToVectorDB.mockImplementation(async () => {
      callOrder.push("ingest");
    });

    await setSchemeApproval("507f1f77bcf86cd799439011", "approved", "admin-id");
    // save happens synchronously; ingest fires via setImmediate
    expect(callOrder).toEqual(["save"]);

    await flushImmediates();
    expect(callOrder).toEqual(["save", "ingest"]);
  });

  it("RAG ingestion fires asynchronously via setImmediate on approval", async () => {
    const scheme = makeScheme();
    mocks.findOne.mockResolvedValue(scheme);

    await setSchemeApproval("507f1f77bcf86cd799439011", "approved", "admin-id");

    // Before flushing, ingest has not been called
    expect(mocks.ingestSchemeToVectorDB).not.toHaveBeenCalled();
    expect(mocks.setImmediate).toHaveBeenCalledTimes(1);

    // After flushing, ingest is called with the scheme snapshot
    await flushImmediates();
    expect(mocks.ingestSchemeToVectorDB).toHaveBeenCalledTimes(1);
  });

  it("does NOT schedule RAG ingestion on rejection", async () => {
    const scheme = makeScheme();
    scheme.eligibilityReview.reviewStatus = "reviewed"; // allow rejection
    mocks.findOne.mockResolvedValue(scheme);

    const result = await setSchemeApproval(
      "507f1f77bcf86cd799439011",
      "rejected",
      "admin-id"
    );

    expect(result.approvalStatus).toBe("rejected");
    expect(mocks.setImmediate).not.toHaveBeenCalled();
    // Eligibility reports are cleared on rejection
    expect(mocks.eligibilityReportDeleteMany).toHaveBeenCalledWith({
      scheme: "507f1f77bcf86cd799439011",
    });
  });

  it("persists review before an explicit publish approval", async () => {
    const scheme = makeScheme();
    scheme.eligibility = {};
    mocks.findOne.mockResolvedValue(scheme);

    const reviewed = await reviewScheme(
      "507f1f77bcf86cd799439011",
      {
        eligibility: { minAge: 18 },
        requiredDocuments: ["Identity proof"],
        exclusionCriteria: [],
        officialSources: [],
        sourceReferences: [],
        reviewNotes: "Verified against official source",
      },
      "admin-id"
    );

    expect(reviewed.approvalStatus).toBe("pending_review");
    expect(reviewed.eligibilityReview.reviewStatus).toBe("reviewed");
    expect(reviewed.eligibilityReview.reviewedBy).toBe("admin-id");

    const published = await setSchemeApproval(
      "507f1f77bcf86cd799439011",
      "approved",
      "admin-id"
    );

    expect(published.approvalStatus).toBe("approved");
    expect(published.eligibilityReview.reviewStatus).toBe("approved");
    expect(mocks.documentsFind).not.toHaveBeenCalled();
  });

  it("stores reviewer ID and timestamp on approval", async () => {
    const scheme = makeScheme();
    mocks.findOne.mockResolvedValue(scheme);
    const before = new Date();

    await setSchemeApproval("507f1f77bcf86cd799439011", "approved", "admin-reviewer");

    const reviewedAt = scheme.eligibilityReview.reviewedAt;
    expect(scheme.eligibilityReview.reviewedBy).toBe("admin-reviewer");
    expect(reviewedAt).toBeInstanceOf(Date);
    expect(reviewedAt.getTime()).toBeGreaterThanOrEqual(before.getTime());
  });

  it("stores reviewer notes on rejection", async () => {
    const scheme = makeScheme();
    mocks.findOne.mockResolvedValue(scheme);

    await setSchemeApproval(
      "507f1f77bcf86cd799439011",
      "rejected",
      "admin-reviewer",
      "Eligibility criteria incomplete"
    );

    expect(scheme.eligibilityReview.reviewNotes).toBe("Eligibility criteria incomplete");
    expect(scheme.approvalStatus).toBe("rejected");
  });

  it("throws 404 for a missing scheme without touching ingestion", async () => {
    mocks.findOne.mockResolvedValue(null);

    await expect(
      setSchemeApproval("507f1f77bcf86cd799439011", "approved", "admin-id")
    ).rejects.toMatchObject({ statusCode: 404 });

    expect(mocks.setImmediate).not.toHaveBeenCalled();
    expect(mocks.ingestSchemeToVectorDB).not.toHaveBeenCalled();
  });

  it("publishing and ingestion statuses remain independent after a failed ingestion", async () => {
    const scheme = makeScheme();
    mocks.findOne.mockResolvedValue(scheme);
    mocks.ingestSchemeToVectorDB.mockRejectedValue(new Error("Vector DB error"));
    vi.spyOn(console, "warn").mockImplementation(() => { });

    const result = await setSchemeApproval(
      "507f1f77bcf86cd799439011",
      "approved",
      "admin-id"
    );

    // Publication is committed
    expect(result.approvalStatus).toBe("approved");
    expect(scheme.save).toHaveBeenCalledTimes(1);

    // Flush RAG — it fails
    await flushImmediates();

    // Publication status is unchanged — ingestion failure does not revert it
    expect(result.approvalStatus).toBe("approved");
    expect(scheme.eligibilityReview.reviewStatus).toBe("approved");
  });
});
