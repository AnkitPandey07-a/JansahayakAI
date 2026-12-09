import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const mocks = vi.hoisted(() => ({
  schemeFindOne: vi.fn(),
  documentExists: vi.fn(),
  documentCreate: vi.fn(),
  documentFindByIdAndDelete: vi.fn(),
  addIngestionJob: vi.fn(),
}));

vi.mock("../src/modules/scheme/scheme.model.js", () => ({
  default: { findOne: (...args) => mocks.schemeFindOne(...args) },
}));

vi.mock("../src/modules/ai/document.model.js", () => ({
  DocumentMetadata: {
    exists: (...args) => mocks.documentExists(...args),
    create: (...args) => mocks.documentCreate(...args),
    findByIdAndDelete: (...args) => mocks.documentFindByIdAndDelete(...args),
  },
}));

vi.mock("../src/modules/ai/chunk.model.js", () => ({
  DocumentChunk: {},
}));

vi.mock("../src/modules/ai/ingestion.queue.js", () => ({
  addIngestionJob: (...args) => mocks.addIngestionJob(...args),
}));

vi.mock("../src/modules/ai/vector.service.js", () => ({
  deleteVectorsByDocumentId: vi.fn(),
}));

import { uploadDocumentService } from "../src/modules/ai/document.service.js";

let tempDir;

beforeEach(() => {
  vi.clearAllMocks();
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "jansasahayak-upload-test-"));
  mocks.schemeFindOne.mockResolvedValue({
    _id: "507f1f77bcf86cd799439011",
    title: "Test Scheme",
  });
  mocks.documentExists.mockResolvedValue(false);
  mocks.documentCreate.mockResolvedValue({
    _id: "507f1f77bcf86cd799439012",
    title: "Test Scheme",
    version: 1,
  });
  mocks.addIngestionJob.mockResolvedValue({ jobId: "job-1", queueType: "bullmq" });
});

afterEach(() => {
  if (tempDir && fs.existsSync(tempDir)) fs.rmSync(tempDir, { recursive: true, force: true });
});

describe("scheme PDF upload", () => {
  it("accepts a PDF for an active pending-review scheme and saves the real scheme reference", async () => {
    const filePath = path.join(tempDir, "scheme.pdf");
    const pdf = Buffer.from("%PDF-1.7\nsample");
    fs.writeFileSync(filePath, pdf);

    const result = await uploadDocumentService({
      file: {
        path: filePath,
        filename: "scheme.pdf",
        originalname: "scheme.pdf",
        size: pdf.length,
      },
      schemeId: "507f1f77bcf86cd799439011",
      userId: "507f1f77bcf86cd799439013",
    });

    expect(mocks.schemeFindOne).toHaveBeenCalledWith({
      _id: "507f1f77bcf86cd799439011",
      isDeleted: false,
      status: "Active",
      isActive: true,
    });
    expect(mocks.documentCreate).toHaveBeenCalledWith(
      expect.objectContaining({ schemeId: "507f1f77bcf86cd799439011" })
    );
    expect(result).toMatchObject({
      schemeId: {
        _id: "507f1f77bcf86cd799439011",
        title: "Test Scheme",
      },
      status: "pending",
      jobId: "job-1",
    });
  });
});
