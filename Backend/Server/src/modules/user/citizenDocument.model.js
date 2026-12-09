import mongoose from "mongoose";

export const CITIZEN_DOCUMENT_TYPES = [
  "AADHAAR",
  "INCOME_CERTIFICATE",
  "CASTE_CERTIFICATE",
  "RESIDENCE_CERTIFICATE",
  "LAND_RECORD",
  "EDUCATION_CERTIFICATE",
  "DISABILITY_CERTIFICATE",
  "BANK_ACCOUNT_PROOF",
  "ACADEMIC_ENROLLMENT_CERTIFICATE",
  "OTHER",
];

const extractedFactSchema = new mongoose.Schema(
  {
    fieldName: { type: String, required: true },
    value: { type: mongoose.Schema.Types.Mixed, default: null },
    sourceDocumentId: { type: mongoose.Schema.Types.ObjectId, ref: "CitizenDocument", required: true },
    sourcePage: { type: Number, min: 1, default: 1 },
    confidenceScore: { type: Number, min: 0, max: 1, default: 0 },
    verificationStatus: {
      type: String,
      enum: ["OCR_EXTRACTED", "USER_CORRECTED", "VERIFIED", "MISSING", "CONFLICT"],
      default: "OCR_EXTRACTED",
    },
    extractedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const citizenDocumentSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    documentType: { type: String, enum: CITIZEN_DOCUMENT_TYPES, required: true, index: true },
    originalName: { type: String, required: true, trim: true },
    fileName: { type: String, required: true, trim: true },
    fileUrl: { type: String, required: true, select: false },
    mimeType: { type: String, required: true },
    fileSize: { type: Number, required: true, min: 1 },
    fileHash: { type: String, required: true, index: true },
    expiresAt: { type: Date, default: null },
    status: {
      type: String,
      enum: ["pending", "processing", "completed", "failed", "ocr_required", "expired"],
      default: "pending",
      index: true,
    },
    processingStatus: {
      type: String,
      enum: ["pending", "processing", "completed", "failed"],
      default: "pending",
    },
    facts: { type: [extractedFactSchema], default: [] },
  },
  { timestamps: true }
);

citizenDocumentSchema.index({ owner: 1, fileHash: 1 }, { unique: true });

export const CitizenDocument = mongoose.model("CitizenDocument", citizenDocumentSchema);
