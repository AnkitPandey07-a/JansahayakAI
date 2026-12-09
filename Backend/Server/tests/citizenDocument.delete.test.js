import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import path from "node:path";

const mocks = vi.hoisted(() => ({
  findOne: vi.fn(),
  recalculateCitizenEligibility: vi.fn(),
  invalidateCitizenEligibilityReports: vi.fn(),
}));

vi.mock("../src/modules/user/citizenDocument.model.js", () => ({
  CitizenDocument: { findOne: (...args) => mocks.findOne(...args) },
  CITIZEN_DOCUMENT_TYPES: [],
}));

vi.mock("../src/modules/eligibility/matching.service.js", () => ({
  recalculateCitizenEligibility: (...args) => mocks.recalculateCitizenEligibility(...args),
  invalidateCitizenEligibilityReports: (...args) => mocks.invalidateCitizenEligibilityReports(...args),
}));

import { deleteCitizenDocumentService } from "../src/modules/user/citizenDocument.service.js";

let tempDir;

beforeEach(() => {
  vi.clearAllMocks();
  tempDir = fs.mkdtempSync(path.join(process.cwd(), "uploads", "documents", "citizen-delete-"));
  mocks.recalculateCitizenEligibility.mockResolvedValue([]);
  mocks.invalidateCitizenEligibilityReports.mockResolvedValue({ deletedCount: 0 });
});

afterEach(() => {
  if (tempDir && fs.existsSync(tempDir)) fs.rmSync(tempDir, { recursive: true, force: true });
});

describe("citizen-owned document deletion", () => {
  it("deletes only an owned document, removes its stored file, and recalculates eligibility", async () => {
    const documentId = "507f1f77bcf86cd799439011";
    const ownerId = "507f1f77bcf86cd799439012";
    const fileUrl = path.join(tempDir, "citizen.pdf");
    fs.writeFileSync(fileUrl, "%PDF-1.7");
    const document = {
      _id: documentId,
      fileUrl,
      deleteOne: vi.fn().mockResolvedValue(undefined),
    };
    mocks.findOne.mockReturnValue({
      select: vi.fn().mockResolvedValue(document),
    });

    await expect(deleteCitizenDocumentService(ownerId, documentId)).resolves.toEqual({
      documentId,
      deleted: true,
    });

    expect(mocks.findOne).toHaveBeenCalledWith({ _id: documentId, owner: ownerId });
    expect(document.deleteOne).toHaveBeenCalledOnce();
    expect(fs.existsSync(fileUrl)).toBe(false);
    expect(mocks.recalculateCitizenEligibility).toHaveBeenCalledWith(ownerId);
  });

  it("denies deleting a document not owned by the citizen", async () => {
    mocks.findOne.mockReturnValue({
      select: vi.fn().mockResolvedValue(null),
    });

    await expect(
      deleteCitizenDocumentService("507f1f77bcf86cd799439012", "507f1f77bcf86cd799439011")
    ).rejects.toMatchObject({ statusCode: 404 });
    expect(mocks.recalculateCitizenEligibility).not.toHaveBeenCalled();
  });
});
