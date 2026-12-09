import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  findById: vi.fn(),
  deleteReportMany: vi.fn(),
  deleteVectorsBySchemeId: vi.fn(),
  deleteVectorsByDocumentId: vi.fn(),
  documentFind: vi.fn(),
}));

vi.mock("../src/modules/scheme/scheme.model.js", () => ({
  default: {
    findById: (...args) => mocks.findById(...args),
  },
}));

vi.mock("../src/modules/eligibility/eligibilityReport.model.js", () => ({
  EligibilityReport: {
    deleteMany: (...args) => mocks.deleteReportMany(...args),
  },
}));

vi.mock("../src/modules/ai/vector.service.js", () => ({
  deleteVectorsBySchemeId: (...args) => mocks.deleteVectorsBySchemeId(...args),
  deleteVectorsByDocumentId: (...args) => mocks.deleteVectorsByDocumentId(...args),
}));

vi.mock("../src/modules/ai/document.model.js", () => ({
  DocumentMetadata: {
    find: (...args) => mocks.documentFind(...args),
  },
}));

import { deleteScheme } from "../src/modules/scheme/scheme.service.js";

const makeScheme = (overrides = {}) => ({
  _id: "507f1f77bcf86cd799439011",
  isDeleted: false,
  isActive: true,
  status: "Active",
  approvalStatus: "approved",
  vectorCleanupStatus: "not_required",
  save: vi.fn().mockResolvedValue(undefined),
  ...overrides,
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.deleteReportMany.mockResolvedValue({ deletedCount: 0 });
  mocks.deleteVectorsBySchemeId.mockResolvedValue(undefined);
  mocks.deleteVectorsByDocumentId.mockResolvedValue(undefined);
  mocks.documentFind.mockReturnValue({
    select: vi.fn().mockResolvedValue([
      { _id: "507f1f77bcf86cd799439012" },
      { _id: "507f1f77bcf86cd799439013" },
    ]),
  });
});

describe("safe scheme deletion", () => {
  it("soft deletes even when Qdrant cleanup succeeds", async () => {
    const scheme = makeScheme();
    mocks.findById.mockResolvedValue(scheme);

    const result = await deleteScheme("507f1f77bcf86cd799439011");

    expect(scheme.isDeleted).toBe(true);
    expect(scheme.isActive).toBe(false);
    expect(scheme.status).toBe("Inactive");
    expect(scheme.vectorCleanupStatus).toBe("completed");
    expect(result.vectorCleanupCompleted).toBe(true);
    expect(mocks.deleteVectorsBySchemeId).toHaveBeenCalledWith("507f1f77bcf86cd799439011");
  });

  it("completes MongoDB deletion and marks cleanup pending when Qdrant is unavailable", async () => {
    const scheme = makeScheme();
    mocks.findById.mockResolvedValue(scheme);
    mocks.deleteVectorsBySchemeId.mockRejectedValue(new Error("Vector database unavailable"));

    const result = await deleteScheme("507f1f77bcf86cd799439011");

    expect(scheme.isDeleted).toBe(true);
    expect(scheme.isActive).toBe(false);
    expect(scheme.vectorCleanupStatus).toBe("pending");
    expect(result.vectorCleanupCompleted).toBe(false);
  });

  it("rejects invalid and missing scheme IDs", async () => {
    await expect(deleteScheme("not-an-object-id")).rejects.toMatchObject({ statusCode: 400 });
    mocks.findById.mockResolvedValue(null);
    await expect(deleteScheme("507f1f77bcf86cd799439011")).rejects.toMatchObject({ statusCode: 404 });
  });

  it("retries cleanup for an already deleted scheme", async () => {
    const scheme = makeScheme({ isDeleted: true, isActive: false, status: "Inactive" });
    mocks.findById.mockResolvedValue(scheme);

    await deleteScheme("507f1f77bcf86cd799439011");

    expect(scheme.save).toHaveBeenCalled();
    expect(mocks.deleteReportMany).not.toHaveBeenCalled();
    expect(mocks.deleteVectorsBySchemeId).toHaveBeenCalledWith("507f1f77bcf86cd799439011");
  });

  it("only cleans vectors belonging to the deleted scheme and its documents", async () => {
    const scheme = makeScheme();
    mocks.findById.mockResolvedValue(scheme);

    await deleteScheme("507f1f77bcf86cd799439011");

    expect(mocks.deleteVectorsBySchemeId).toHaveBeenCalledTimes(1);
    expect(mocks.deleteVectorsBySchemeId).toHaveBeenCalledWith("507f1f77bcf86cd799439011");
    expect(mocks.deleteVectorsByDocumentId).toHaveBeenNthCalledWith(1, "507f1f77bcf86cd799439012");
    expect(mocks.deleteVectorsByDocumentId).toHaveBeenNthCalledWith(2, "507f1f77bcf86cd799439013");
  });
});
