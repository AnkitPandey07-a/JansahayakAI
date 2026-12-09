import mongoose from "mongoose";

const documentSchema = new mongoose.Schema(
  {
    schemeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Scheme",
      required: false,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    fileName: {
      type: String,
      required: true,
      trim: true,
    },
    originalName: {
      type: String,
      required: true,
      trim: true,
    },
    fileUrl: {
      type: String,
      required: true,
    },
    fileSize: {
      type: Number,
      default: 0,
    },
    fileHash: {
      type: String,
      index: true,
    },
    uploadKey: {
      type: String,
      unique: true,
      sparse: true,
    },
    mimeType: {
      type: String,
      default: "application/pdf",
    },
    documentType: {
      type: String,
      enum: ["PDF", "DOCX", "Guideline", "FAQ", "Notification", "Circular", "Rules", "Other"],
      default: "PDF",
    },
    status: {
      type: String,
      enum: ["pending", "processing", "completed", "failed", "ocr_required", "deleted"],
      default: "pending",
      index: true,
    },
    isDeleted: {
      type: Boolean,
      default: false,
      index: true,
    },
    vectorCleanupStatus: {
      type: String,
      enum: ["not_required", "pending", "completed"],
      default: "not_required",
      index: true,
    },
    error: {
      type: String,
      default: null,
    },
    chunkCount: {
      type: Number,
      default: 0,
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    version: {
      type: Number,
      default: 1,
    },
  },
  {
    timestamps: true,
  }
);

export const DocumentMetadata = mongoose.model("DocumentMetadata", documentSchema);
