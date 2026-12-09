import mongoose from "mongoose";

const eligibilitySchema = new mongoose.Schema(
  {
    minAge: {
      type: Number,
      min: 0,
    },
    maxAge: {
      type: Number,
      min: 0,
    },
    minIncome: {
      type: Number,
      min: 0,
    },
    maxIncome: {
      type: Number,
      min: 0,
    },
    gender: {
      type: String,
      enum: ["Male", "Female", "Other", "Any"],
      default: "Any",
    },
    socialCategories: [
      {
        type: String,
        enum: ["General", "EWS", "OBC", "SC", "ST", "Any"],
      },
    ],
    occupations: [
      {
        type: String,
      },
    ],
    states: [
      {
        type: String,
      },
    ],
    districts: [
      {
        type: String,
      },
    ],
    educationLevels: [
      {
        type: String,
      },
    ],
    disabilityRequired: {
      type: Boolean,
      default: false,
    },
    maritalStatus: {
      type: String,
      enum: ["Single", "Married", "Widowed", "Divorced", "Any"],
      default: "Any",
    },
  },
  { _id: false }
);

const sourceReferenceSchema = new mongoose.Schema(
  {
    documentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "DocumentMetadata",
      default: null,
    },
    title: { type: String, trim: true, default: "" },
    page: { type: Number, min: 1, default: null },
    section: { type: String, trim: true, default: "" },
  },
  { _id: false }
);

const officialSourceSchema = new mongoose.Schema(
  {
    title: { type: String, trim: true, required: true },
    url: { type: String, trim: true, required: true },
  },
  { _id: false }
);

const eligibilityReviewSchema = new mongoose.Schema(
  {
    extractedEligibility: {
      type: eligibilitySchema,
      default: null,
    },
    extractedRequiredDocuments: {
      type: [String],
      default: [],
    },
    extractedExclusionCriteria: {
      type: [String],
      default: [],
    },
    reviewStatus: {
      type: String,
      enum: ["unreviewed", "reviewed", "approved", "rejected"],
      default: "unreviewed",
    },
    reviewNotes: { type: String, trim: true, default: "" },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    reviewedAt: { type: Date, default: null },
  },
  { _id: false }
);

const schemeSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },

    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    description: {
      type: String,
      required: true,
      trim: true,
    },

    ministry: {
      type: String,
      required: true,
      trim: true,
    },

    category: {
      type: String,
      required: true,
      enum: [
        "Agriculture",
        "Education",
        "Healthcare",
        "Employment",
        "Women",
        "Housing",
        "Business",
        "Social Welfare",
        "Scholarship",
        "Pension",
        "Financial Assistance",
        "Skill Development",
        "Other",
      ],
    },

    benefits: {
      type: [String],
      default: [],
    },

    requiredDocuments: {
      type: [String],
      default: [],
    },

    exclusionCriteria: {
      type: [String],
      default: [],
    },

    officialSources: {
      type: [officialSourceSchema],
      default: [],
    },

    sourceReferences: {
      type: [sourceReferenceSchema],
      default: [],
    },

    approvalStatus: {
      type: String,
      enum: ["draft", "pending_review", "approved", "rejected"],
      default: "pending_review",
      index: true,
    },

    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },

    eligibilityReview: {
      type: eligibilityReviewSchema,
      default: () => ({ reviewStatus: "unreviewed" }),
    },

    applicationMode: {
      type: String,
      enum: ["Online", "Offline", "Both"],
      default: "Online",
    },

    applicationLink: {
      type: String,
      trim: true,
    },

    applicationProcess: {
      type: [String],
      default: [],
    },

    status: {
      type: String,
      enum: ["Active", "Inactive", "Upcoming", "Expired"],
      default: "Active",
    },

    eligibility: {
      type: eligibilitySchema,
      default: () => ({}),
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    isDeleted: {
      type: Boolean,
      default: false,
    },

    vectorCleanupStatus: {
      type: String,
      enum: ["not_required", "pending", "completed", "failed"],
      default: "not_required",
      index: true,
    },
    vectorCleanupError: {
      type: String,
      default: null,
      select: false,
    },
  },
  {
    timestamps: true,
  }
);

export default mongoose.model("Scheme", schemeSchema);