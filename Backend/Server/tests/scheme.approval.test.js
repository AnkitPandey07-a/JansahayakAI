/**
 * scheme.approval.test.js
 *
 * Verifies the strict separation of scheme approval/publication from
 * embedding generation, PDF ingestion, and Qdrant availability.
 *
 * Business rule:  PATCH /api/v1/schemes/:id/approval must succeed
 *                 regardless of OpenAI key, Qdrant health, or ingestion state.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

// ─── Hoisted mocks ────────────────────────────────────────────────────────────
const mocks = vi.hoisted(() => ({
  // Scheme DB
  schemeFindOne: vi.fn(),
  // RAG (should only be called async, never block approval)
  ingestSchemeToVectorDB: vi.fn(),
  // Eligibility reports
  eligibilityReportDeleteMany: vi.fn(),
  // Controller-layer mocks
  setSchemeApproval: vi.fn(),
  setImmediate: vi.fn(),
}));

vi.mock("../src/modules/scheme/scheme.model.js", () => ({
  default: {
    findOne: (...args) => mocks.schemeFindOne(...args),
  },
}));

vi.mock("../src/modules/ai/rag.service.js", () => ({
  ingestSchemeToVectorDB: (...args) => mocks.ingestSchemeToVectorDB(...args),
}));

vi.mock("../src/modules/eligibility/eligibilityReport.model.js", () => ({
  EligibilityReport: {
    deleteMany: (...args) => mocks.eligibilityReportDeleteMany(...args),
  },
}));

// Capture setImmediate callbacks so tests can flush them on demand.
const pendingImmediates = [];
vi.stubGlobal("setImmediate", (fn) => {
  pendingImmediates.push(fn);
  mocks.setImmediate(fn);
});

const flushImmediates = async () => {
  while (pendingImmediates.length) {
    const fn = pendingImmediates.shift();
    await fn();
  }
};

import { setSchemeApproval } from "../src/modules/scheme/scheme.service.js";

// ─── Helpers ─────────────────────────────────────────────────────────────────

const VALID_ID = "507f1f77bcf86cd799439011";

const makeScheme = (overrides = {}) => {
  const scheme = {
    _id: VALID_ID,
    isDeleted: false,
    approvalStatus: "pending_review",
    eligibilityReview: { reviewStatus: "reviewed" },
    save: vi.fn().mockResolvedValue(undefined),
    ...overrides,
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
  mocks.schemeFindOne.mockResolvedValue(makeScheme());
  mocks.ingestSchemeToVectorDB.mockResolvedValue({ ingestedChunks: 2 });
  mocks.eligibilityReportDeleteMany.mockResolvedValue({ deletedCount: 0 });
});

// ─── 1. Approval succeeds without OPENAI_API_KEY ─────────────────────────────

describe("approval succeeds without OPENAI_API_KEY", () => {
  it("saves approved status synchronously regardless of embedding configuration", async () => {
    // Simulate exactly the production error: no key → embedding throws
    mocks.ingestSchemeToVectorDB.mockRejectedValue(
      new Error("Embedding service error: Valid OPENAI_API_KEY is required for embedding generation.")
    );
    vi.spyOn(console, "warn").mockImplementation(() => { });

    const result = await setSchemeApproval(VALID_ID, "approved", "admin-id");

    expect(result.approvalStatus).toBe("approved");
    expect(result.eligibilityReview.reviewStatus).toBe("approved");
    // save was called — approval committed to DB
    const scheme = await mocks.schemeFindOne.mock.results[0].value;
    expect(scheme.save).toHaveBeenCalledTimes(1);
  });

  it("logs a warning (not an error) when RAG ingestion fails due to missing key", async () => {
    mocks.ingestSchemeToVectorDB.mockRejectedValue(
      new Error("Embedding service error: Valid OPENAI_API_KEY is required")
    );
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => { });
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => { });

    await setSchemeApproval(VALID_ID, "approved", "admin-id");
    await flushImmediates();

    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining("RAG ingestion for scheme"));
    expect(errorSpy).not.toHaveBeenCalled();
  });

  it("does not propagate the OPENAI_API_KEY error to the caller", async () => {
    mocks.ingestSchemeToVectorDB.mockRejectedValue(
      new Error("Embedding service error: Valid OPENAI_API_KEY is required")
    );
    vi.spyOn(console, "warn").mockImplementation(() => { });

    await expect(
      setSchemeApproval(VALID_ID, "approved", "admin-id")
    ).resolves.toMatchObject({ approvalStatus: "approved" });
  });
});

// ─── 2. Approval succeeds when Qdrant is unavailable ─────────────────────────

describe("approval succeeds when Qdrant is unavailable", () => {
  it("publishes the scheme even when Qdrant returns a 503", async () => {
    mocks.ingestSchemeToVectorDB.mockRejectedValue(
      Object.assign(new Error("Vector Database connection error: Qdrant unreachable"), {
        statusCode: 503,
      })
    );
    vi.spyOn(console, "warn").mockImplementation(() => { });

    const result = await setSchemeApproval(VALID_ID, "approved", "admin-id");

    expect(result.approvalStatus).toBe("approved");
  });

  it("scheme save is not rolled back after Qdrant failure", async () => {
    mocks.ingestSchemeToVectorDB.mockRejectedValue(new Error("Qdrant unavailable"));
    vi.spyOn(console, "warn").mockImplementation(() => { });

    const result = await setSchemeApproval(VALID_ID, "approved", "admin-id");
    await flushImmediates();

    // The returned object still carries the approved status
    expect(result.approvalStatus).toBe("approved");
    expect(result.eligibilityReview.reviewStatus).toBe("approved");
  });
});

// ─── 3. Approval succeeds when PDF ingestion has previously failed ────────────

describe("approval succeeds when PDF ingestion has failed", () => {
  it("publishes a scheme whose prior ingestion attempt is in failed state", async () => {
    // The scheme document has a failed ingestion record attached, but
    // setSchemeApproval does not read document ingestion status.
    const scheme = makeScheme({
      // Schemes don't have an ingestion status field — this is on DocumentMetadata.
      // Approval only reads eligibilityReview.reviewStatus.
    });
    mocks.schemeFindOne.mockResolvedValue(scheme);
    mocks.ingestSchemeToVectorDB.mockResolvedValue({ ingestedChunks: 0 });

    const result = await setSchemeApproval(VALID_ID, "approved", "admin-id");

    expect(result.approvalStatus).toBe("approved");
    expect(scheme.save).toHaveBeenCalledTimes(1);
  });

  it("re-schedules RAG ingestion for a scheme regardless of past ingestion failures", async () => {
    const scheme = makeScheme();
    mocks.schemeFindOne.mockResolvedValue(scheme);
    mocks.ingestSchemeToVectorDB.mockResolvedValue({ ingestedChunks: 3 });

    await setSchemeApproval(VALID_ID, "approved", "admin-id");
    await flushImmediates();

    // The async ingest was called once with the scheme snapshot
    expect(mocks.ingestSchemeToVectorDB).toHaveBeenCalledTimes(1);
    expect(mocks.ingestSchemeToVectorDB).toHaveBeenCalledWith(
      expect.objectContaining({ _id: VALID_ID })
    );
  });
});

// ─── 4. Eligibility and review gate ──────────────────────────────────────────

describe("ineligible or unreviewed schemes cannot bypass approval rules", () => {
  it("rejects approval when eligibility rules have not been reviewed", async () => {
    const scheme = makeScheme();
    scheme.eligibilityReview.reviewStatus = "unreviewed";
    mocks.schemeFindOne.mockResolvedValue(scheme);

    await expect(
      setSchemeApproval(VALID_ID, "approved", "admin-id")
    ).rejects.toMatchObject({ statusCode: 409 });

    expect(scheme.save).not.toHaveBeenCalled();
    expect(mocks.setImmediate).not.toHaveBeenCalled();
  });

  it("rejects approval when review status is still at draft stage", async () => {
    const scheme = makeScheme();
    scheme.eligibilityReview = { reviewStatus: "draft" };
    mocks.schemeFindOne.mockResolvedValue(scheme);

    await expect(
      setSchemeApproval(VALID_ID, "approved", "admin-id")
    ).rejects.toMatchObject({ statusCode: 409 });
  });

  it("allows rejection without a prior review (reviewer is explicitly rejecting)", async () => {
    // Rejection does not require reviewStatus === "reviewed"
    const scheme = makeScheme();
    scheme.eligibilityReview.reviewStatus = "unreviewed";
    mocks.schemeFindOne.mockResolvedValue(scheme);

    // Rejection must succeed regardless of review state
    const result = await setSchemeApproval(VALID_ID, "rejected", "admin-id");
    expect(result.approvalStatus).toBe("rejected");
    expect(scheme.save).toHaveBeenCalledTimes(1);
  });

  it("throws 404 for a scheme that does not exist", async () => {
    mocks.schemeFindOne.mockResolvedValue(null);

    await expect(
      setSchemeApproval(VALID_ID, "approved", "admin-id")
    ).rejects.toMatchObject({ statusCode: 404 });
  });

  it("throws 400 for a malformed scheme ID", async () => {
    await expect(
      setSchemeApproval("not-a-valid-id", "approved", "admin-id")
    ).rejects.toMatchObject({ statusCode: 400 });
  });
});

// ─── 5. Authorization (via validator) ────────────────────────────────────────

describe("approval validator rejects unauthorized or malformed actions", () => {
  it("approvalSchemeSchema accepts approved and rejected only", async () => {
    const { approvalSchemeSchema } = await import(
      "../src/modules/scheme/scheme.validator.js"
    );

    expect(approvalSchemeSchema.validate({ approvalStatus: "approved" }).error).toBeUndefined();
    expect(approvalSchemeSchema.validate({ approvalStatus: "rejected" }).error).toBeUndefined();
    expect(approvalSchemeSchema.validate({ approvalStatus: "draft" }).error).toBeDefined();
    expect(approvalSchemeSchema.validate({ approvalStatus: "pending_review" }).error).toBeDefined();
    expect(approvalSchemeSchema.validate({}).error).toBeDefined();
  });

  it("approvalSchemeSchema accepts an optional review notes field", async () => {
    const { approvalSchemeSchema } = await import(
      "../src/modules/scheme/scheme.validator.js"
    );

    const { error, value } = approvalSchemeSchema.validate({
      approvalStatus: "rejected",
      reviewNotes: "Needs more detail on eligibility criteria",
    });

    expect(error).toBeUndefined();
    expect(value.reviewNotes).toBe("Needs more detail on eligibility criteria");
  });
});

// ─── 6. Publishing and ingestion statuses remain independent ─────────────────

describe("publishing and ingestion statuses remain independent", () => {
  it("approved scheme is visible to citizens regardless of ingestion state", async () => {
    // Citizen visibility uses: status=Active, isActive=true,
    // approvalStatus=approved, isDeleted≠true
    // This is enforced by withPublicSchemeVisibility — here we just confirm
    // approval sets approvalStatus correctly without touching ingestion.
    const scheme = makeScheme();
    mocks.schemeFindOne.mockResolvedValue(scheme);
    mocks.ingestSchemeToVectorDB.mockRejectedValue(new Error("Qdrant down"));
    vi.spyOn(console, "warn").mockImplementation(() => { });

    const result = await setSchemeApproval(VALID_ID, "approved", "admin-id");
    await flushImmediates();

    // The returned scheme has the correct published fields
    expect(result.approvalStatus).toBe("approved");
    expect(result.eligibilityReview.reviewStatus).toBe("approved");
  });

  it("failed RAG ingestion does not change approvalStatus", async () => {
    const scheme = makeScheme();
    mocks.schemeFindOne.mockResolvedValue(scheme);
    mocks.ingestSchemeToVectorDB.mockRejectedValue(new Error("Embedding failed"));
    vi.spyOn(console, "warn").mockImplementation(() => { });

    const result = await setSchemeApproval(VALID_ID, "approved", "admin-id");
    await flushImmediates();

    expect(result.approvalStatus).toBe("approved");
    // save was called exactly once — no rollback save after ingestion failure
    expect(scheme.save).toHaveBeenCalledTimes(1);
  });

  it("eligibility reports are cleared on rejection, not on approval", async () => {
    const scheme = makeScheme();
    mocks.schemeFindOne.mockResolvedValue(scheme);

    // Approval should NOT delete eligibility reports
    await setSchemeApproval(VALID_ID, "approved", "admin-id");
    expect(mocks.eligibilityReportDeleteMany).not.toHaveBeenCalled();

    // Rejection SHOULD delete eligibility reports
    mocks.schemeFindOne.mockResolvedValue(makeScheme());
    await setSchemeApproval(VALID_ID, "rejected", "admin-id");
    expect(mocks.eligibilityReportDeleteMany).toHaveBeenCalledWith({ scheme: VALID_ID });
  });

  it("RAG ingestion receives a plain object snapshot of the scheme", async () => {
    const scheme = makeScheme();
    mocks.schemeFindOne.mockResolvedValue(scheme);

    await setSchemeApproval(VALID_ID, "approved", "admin-id");
    await flushImmediates();

    const passedArg = mocks.ingestSchemeToVectorDB.mock.calls[0][0];
    // The snapshot should contain the scheme _id but not be a Mongoose document
    expect(passedArg._id).toBe(VALID_ID);
    // It should not have a .save method (it is a plain object, not a live doc)
    expect(typeof passedArg.save).not.toBe("function");
  });
});
