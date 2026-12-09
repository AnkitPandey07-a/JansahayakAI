import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import fs from "fs";
import os from "os";
import path from "path";

const mocks = vi.hoisted(() => ({
  pdfText: "",
  document: {
    _id: "507f1f77bcf86cd799439011",
    schemeId: "507f1f77bcf86cd799439012",
    title: "Guideline",
    fileUrl: "",
    status: "pending",
    chunkCount: 0,
    version: 1,
    error: null,
    save: vi.fn(),
  },
  findDocument: vi.fn(),
  findChunks: vi.fn(),
  deleteChunks: vi.fn(),
  insertChunks: vi.fn(),
  findScheme: vi.fn(),
  embedChunks: vi.fn(),
  indexChunks: vi.fn(),
  deleteVectors: vi.fn(),
}));

vi.mock("../src/config/redis.js", () => ({
  redisClient: null,
  isRedisConnected: false,
}));

vi.mock("pdf-parse", () => ({
  PDFParse: class {
    async load() {}
    async getText() {
      return { text: mocks.pdfText, total: 1 };
    }
    async destroy() {}
  },
}));

vi.mock("../src/modules/ai/document.model.js", () => ({
  DocumentMetadata: {
    findById: (...args) => mocks.findDocument(...args),
  },
}));

vi.mock("../src/modules/ai/chunk.model.js", () => ({
  DocumentChunk: {
    find: (...args) => mocks.findChunks(...args),
    deleteMany: (...args) => mocks.deleteChunks(...args),
    insertMany: (...args) => mocks.insertChunks(...args),
  },
}));

vi.mock("../src/modules/scheme/scheme.model.js", () => ({
  default: {
    findById: (...args) => mocks.findScheme(...args),
  },
}));

vi.mock("../src/modules/ai/embedding.service.js", () => ({
  embedDocumentChunks: (...args) => mocks.embedChunks(...args),
}));

vi.mock("../src/modules/ai/vector.service.js", () => ({
  indexDocumentChunksInQdrant: (...args) => mocks.indexChunks(...args),
  deleteVectorsByDocumentId: (...args) => mocks.deleteVectors(...args),
}));

const { chunkDocumentText, cleanExtractedText, processDocumentTask } =
  await import("../src/modules/ai/ingestion.worker.js");

let tempDirectory;

beforeEach(() => {
  vi.clearAllMocks();
  tempDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "jansahayak-ingestion-"));
  mocks.document.fileUrl = path.join(tempDirectory, "test.pdf");
  mocks.document.status = "pending";
  mocks.document.chunkCount = 0;
  mocks.document.version = 1;
  mocks.document.error = null;
  fs.writeFileSync(mocks.document.fileUrl, "%PDF-1.4 test fixture");
  mocks.pdfText =
    "ELIGIBILITY CRITERIA\n\n" +
    "This government scheme provides benefits to eligible applicants. ".repeat(40);
  mocks.findDocument.mockResolvedValue(mocks.document);
  mocks.document.save.mockResolvedValue(undefined);
  mocks.findChunks.mockImplementation(() => {
    const isFastPathCheck = mocks.findChunks.mock.calls.length === 1;
    const insertedChunks = mocks.insertChunks.mock.calls[0]?.[0] || [];
    const chunks = isFastPathCheck
      ? []
      : insertedChunks.map((chunk, index) => ({
          ...chunk,
          _id: `chunk-${index}`,
          embedding: [0.1, 0.2],
          embeddingStatus: "completed",
        }));
    return { select: vi.fn().mockResolvedValue(chunks) };
  });
  mocks.deleteChunks.mockResolvedValue({ deletedCount: 0 });
  mocks.insertChunks.mockImplementation(async (chunks) =>
    chunks.map((chunk, index) => ({ ...chunk, _id: `chunk-${index}` }))
  );
  mocks.findScheme.mockReturnValue({
    select: vi.fn().mockResolvedValue({ title: "Sample Scheme" }),
  });
  mocks.embedChunks.mockImplementation(async (chunks) => ({
    embeddedCount: chunks.length,
    skippedCount: 0,
  }));
  mocks.indexChunks.mockImplementation(async (chunks) => ({
    indexedCount: chunks.length,
  }));
  mocks.deleteVectors.mockResolvedValue(undefined);
});

afterEach(() => {
  fs.rmSync(tempDirectory, { recursive: true, force: true });
});

describe("PDF ingestion pipeline", () => {
  it("cleans text and produces overlapping section-aware chunks", () => {
    expect(cleanExtractedText("Line one\r\n\r\n\r\nLine two")).toBe("Line one\n\nLine two");

    const chunks = chunkDocumentText(`ELIGIBILITY CRITERIA\n\n${"A".repeat(1500)}`, 600, 80);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((chunk) => chunk.text.length <= 600)).toBe(true);
    expect(chunks.every((chunk) => chunk.section === "ELIGIBILITY CRITERIA")).toBe(true);
    expect(chunks[1].text.slice(-80)).toBe(chunks[2].text.slice(0, 80));
  });

  it("embeds chunks, persists them, and upserts source metadata to Qdrant", async () => {
    const result = await processDocumentTask({
      documentId: String(mocks.document._id),
      version: 1,
    });

    expect(result.status).toBe("completed");
    expect(result.chunkCount).toBeGreaterThan(0);
    expect(mocks.embedChunks).toHaveBeenCalled();
    expect(mocks.indexChunks).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({
          documentId: mocks.document._id,
          schemeId: mocks.document.schemeId,
          schemeTitle: "Sample Scheme",
          section: "ELIGIBILITY CRITERIA",
        }),
      ]),
      mocks.document
    );
    expect(mocks.document.status).toBe("completed");
  });

  it("does not generate embeddings for PDFs without usable text", async () => {
    mocks.pdfText = "   \n";

    const result = await processDocumentTask({
      documentId: String(mocks.document._id),
      version: 1,
    });

    expect(result.status).toBe("ocr_required");
    expect(mocks.embedChunks).not.toHaveBeenCalled();
    expect(mocks.document.status).toBe("ocr_required");
  });

  it("ignores jobs superseded by a newer re-index version", async () => {
    mocks.document.version = 2;

    const result = await processDocumentTask({
      documentId: String(mocks.document._id),
      version: 1,
    });

    expect(result.status).toBe("superseded");
    expect(mocks.document.save).not.toHaveBeenCalled();
    expect(mocks.embedChunks).not.toHaveBeenCalled();
  });

  it("marks the document failed and clears partial vectors after Qdrant errors", async () => {
    mocks.indexChunks.mockRejectedValue(new Error("Qdrant unavailable"));

    await expect(processDocumentTask({
      documentId: String(mocks.document._id),
      version: 1,
    })).rejects.toThrow("Qdrant unavailable");

    expect(mocks.document.status).toBe("failed");
    expect(mocks.deleteVectors).toHaveBeenCalledTimes(2);
  });
});
