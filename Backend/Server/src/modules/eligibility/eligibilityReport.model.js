import mongoose from "mongoose";

const criterionSchema = new mongoose.Schema(
  {
    fieldName: { type: String, required: true },
    status: { type: String, enum: ["MATCHED", "FAILED", "UNKNOWN"], required: true },
    mandatory: { type: Boolean, default: true },
    actualValue: { type: mongoose.Schema.Types.Mixed, default: null },
    requiredValue: { type: mongoose.Schema.Types.Mixed, default: null },
    explanation: { type: String, default: "" },
  },
  { _id: false }
);

const documentSummarySchema = new mongoose.Schema(
  {
    documentType: { type: String, required: true },
    documentId: { type: mongoose.Schema.Types.ObjectId, ref: "CitizenDocument", default: null },
    reason: { type: String, default: "" },
  },
  { _id: false }
);

const eligibilityReportSchema = new mongoose.Schema(
  {
    citizen: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    scheme: { type: mongoose.Schema.Types.ObjectId, ref: "Scheme", required: true, index: true },
    schemeTitle: { type: String, required: true },
    eligibilityStatus: {
      type: String,
      enum: ["ELIGIBLE", "SEMI_ELIGIBLE", "NOT_ELIGIBLE", "NOT_EVALUATED"],
      required: true,
      index: true,
    },
    finalStatus: {
      type: String,
      enum: ["eligible", "semi_eligible", "not_eligible", "not_evaluated"],
      required: true,
      index: true,
    },
    coveragePercentage: { type: Number, min: 0, max: 100, required: true },
    eligibilityPercentage: { type: Number, min: 0, max: 100, required: true },
    coverageExplanation: { type: String, required: true },
    calculationBreakdown: {
      numerator: { type: Number, default: 0 },
      denominator: { type: Number, default: 0 },
      matched: { type: Number, default: 0 },
      failed: { type: Number, default: 0 },
      unknown: { type: Number, default: 0 },
      formula: { type: String, default: "" },
    },
    eligibleCriteria: { type: [criterionSchema], default: [] },
    ineligibleCriteria: { type: [criterionSchema], default: [] },
    missingInformation: { type: [criterionSchema], default: [] },
    criteria: {
      total: { type: Number, default: 0 },
      matched: { type: Number, default: 0 },
      failed: { type: Number, default: 0 },
      unknown: { type: Number, default: 0 },
    },
    criteriaEvaluation: { type: [criterionSchema], default: [] },
    availableDocuments: { type: [documentSummarySchema], default: [] },
    missingDocuments: { type: [documentSummarySchema], default: [] },
    expiredDocuments: { type: [documentSummarySchema], default: [] },
    unreadableDocuments: { type: [documentSummarySchema], default: [] },
    officialSources: { type: [mongoose.Schema.Types.Mixed], default: [] },
    aiExplanation: { type: String, default: "" },
  },
  { timestamps: true }
);

eligibilityReportSchema.index({ citizen: 1, scheme: 1 }, { unique: true });

export const EligibilityReport = mongoose.model("EligibilityReport", eligibilityReportSchema);
