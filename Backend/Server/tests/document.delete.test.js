import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  findById: vi.fn(),
  deleteChunks: vi.fn(),
  deleteVectors: vi.fn(),
}));

vi.mock("../src/modules/ai/document.model.js", () => ({
  DocumentMetadata: {
    findById: (...args) => mocks.findById(...args),
  },
}));

vi.mock("../src/modules/ai/chunk.model.js", () => ({
  DocumentChunk: {
    deleteMany: (...args) => mocks.deleteChunks(...args),
  },
}));

vi.mock("../src/modules/ai/ingestion.queue.js", () => ({
  addIngestionJob: vi.fn(),
}));

vi.mock("../src/modules/ai/vector.service.js", () => ({
  deleteVectorsByDocumentId: (...args) => mocks.deleteVectors(...args),
}));

import {
  deleteDocumentService,
  retryDocumentVectorCleanupService,
} from "../src/modules/ai/document.service.js";

const documentId = "507f1f77bcf86cd799439011";
const makeDocument = (overrides = {}) => ({
  _id: documentId,
  version: 1,
  status: "completed",
  isDeleted: false,
  vectorCleanupStatus: "not_required",
  fileUrl: "",
  save: vi.fn().mockResolvedValue(undefined),
  ...overrides,
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.deleteChunks.mockResolvedValue({ deletedCount: 2 });
  mocks.deleteVectors.mockResolvedValue(undefined);
});

describe("document deletion", () => {
  it("deletes Mongo document state and vector points when Qdrant is available", async () => {
    const doc = makeDocument();
    mocks.findById.mockResolvedValue(doc);

    const result = await deleteDocumentService(documentId);

    expect(doc.isDeleted).toBe(true);
    expect(doc.status).toBe("deleted");
    expect(doc.version).toBe(2);
    expect(doc.vectorCleanupStatus).toBe("completed");
    expect(mocks.deleteChunks).toHaveBeenCalledWith({ documentId });
    expect(mocks.deleteVectors).toHaveBeenCalledWith(documentId);
    expect(result.vectorCleanupStatus).toBe("completed");
  });

  it("succeeds when Qdrant is unavailable and leaves cleanup pending", async () => {
    const doc = makeDocument();
    mocks.findById.mockResolvedValue(doc);
    mocks.deleteVectors.mockRejectedValue(new Error("Qdrant unavailable"));
    const warning = vi.spyOn(console, "warn").mockImplementation(() => {});

    const result = await deleteDocumentService(documentId);

    expect(doc.isDeleted).toBe(true);
    expect(doc.vectorCleanupStatus).toBe("pending");
    expect(result.vectorCleanupStatus).toBe("pending");
    expect(warning).toHaveBeenCalledWith(expect.stringContaining(documentId));
    warning.mockRestore();
  });

  it("rejects malformed or unknown document IDs", async () => {
    await expect(deleteDocumentService("bad-id")).rejects.toMatchObject({ statusCode: 400 });
    mocks.findById.mockResolvedValue(null);
    await expect(deleteDocumentService(documentId)).rejects.toMatchObject({ statusCode: 404 });
  });

  it("retries cleanup for a document already marked deleted", async () => {
    const doc = makeDocument({ isDeleted: true, status: "deleted", vectorCleanupStatus: "pending" });
    mocks.findById.mockResolvedValue(doc);

    const result = await retryDocumentVectorCleanupService(documentId);

    expect(mocks.deleteChunks).not.toHaveBeenCalled();
    expect(mocks.deleteVectors).toHaveBeenCalledWith(documentId);
    expect(doc.vectorCleanupStatus).toBe("completed");
    expect(result.vectorCleanupStatus).toBe("completed");
  });

  it("is idempotent and only removes vectors scoped to this document ID", async () => {
    const doc = makeDocument({ isDeleted: true, status: "deleted" });
    mocks.findById.mockResolvedValue(doc);

    await deleteDocumentService(documentId);
    await deleteDocumentService(documentId);

    expect(mocks.deleteVectors).toHaveBeenCalledTimes(2);
    expect(mocks.deleteVectors).toHaveBeenNthCalledWith(1, documentId);
    expect(mocks.deleteVectors).toHaveBeenNthCalledWith(2, documentId);
    expect(mocks.deleteChunks).not.toHaveBeenCalled();
  });
});
