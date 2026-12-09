import Joi from "joi";

export const createSchemeSchema = Joi.object({
  title: Joi.string().trim().max(150).required(),

  slug: Joi.string().trim().lowercase().pattern(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).required(),

  description: Joi.string().trim().required(),

  ministry: Joi.string().trim().required(),

  category: Joi.string()
    .valid(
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
      "Other"
    )
    .required(),

  benefits: Joi.array().items(Joi.string()).default([]),

  requiredDocuments: Joi.array().items(Joi.string()).default([]),

  exclusionCriteria: Joi.array().items(Joi.string().trim()).default([]),

  officialSources: Joi.array().items(
    Joi.object({
      title: Joi.string().trim().required(),
      url: Joi.string().uri({ scheme: ["http", "https"] }).required(),
    })
  ).default([]),

  sourceReferences: Joi.array().items(
    Joi.object({
      documentId: Joi.string().pattern(/^[a-f\d]{24}$/i),
      title: Joi.string().trim().allow(""),
      page: Joi.number().integer().min(1),
      section: Joi.string().trim().allow(""),
    })
  ).default([]),

  isActive: Joi.boolean().default(true),

  eligibilityReview: Joi.object({
    extractedEligibility: Joi.object({
      minAge: Joi.number().min(0),
      maxAge: Joi.number().min(0),
      minIncome: Joi.number().min(0),
      maxIncome: Joi.number().min(0),
      gender: Joi.string().valid("Male", "Female", "Other", "Any"),
      socialCategories: Joi.array().items(Joi.string().valid("General", "EWS", "OBC", "SC", "ST", "Any")),
      occupations: Joi.array().items(Joi.string()),
      states: Joi.array().items(Joi.string()),
      districts: Joi.array().items(Joi.string()),
      educationLevels: Joi.array().items(Joi.string()),
      disabilityRequired: Joi.boolean(),
      maritalStatus: Joi.string().valid("Single", "Married", "Widowed", "Divorced", "Any"),
    }),
    extractedRequiredDocuments: Joi.array().items(Joi.string().trim()),
    extractedExclusionCriteria: Joi.array().items(Joi.string().trim()),
  }),

  applicationMode: Joi.string()
    .valid("Online", "Offline", "Both")
    .default("Online"),

  applicationLink: Joi.string().allow("").uri({ scheme: ["http", "https"] }),

  applicationProcess: Joi.array().items(Joi.string()).default([]),

  status: Joi.string()
    .valid("Active", "Inactive", "Upcoming", "Expired")
    .default("Active"),

  eligibility: Joi.object({
    minAge: Joi.number().min(0),

    maxAge: Joi.number().min(0),

    minIncome: Joi.number().min(0),

    maxIncome: Joi.number().min(0),

    gender: Joi.string()
      .valid("Male", "Female", "Other", "Any")
      .default("Any"),

    socialCategories: Joi.array().items(
      Joi.string().valid("General", "EWS", "OBC", "SC", "ST", "Any")
    ),

    occupations: Joi.array().items(Joi.string()),

    states: Joi.array().items(Joi.string()),

    districts: Joi.array().items(Joi.string()),

    educationLevels: Joi.array().items(Joi.string()),

    disabilityRequired: Joi.boolean(),

    maritalStatus: Joi.string().valid(
      "Single",
      "Married",
      "Widowed",
      "Divorced",
      "Any"
    ),
  }).custom((eligibility, helpers) => {
    if (eligibility.minAge != null && eligibility.maxAge != null && eligibility.minAge > eligibility.maxAge) {
      return helpers.error("any.invalid", { message: "minAge must not exceed maxAge" });
    }
    if (eligibility.minIncome != null && eligibility.maxIncome != null && eligibility.minIncome > eligibility.maxIncome) {
      return helpers.error("any.invalid", { message: "minIncome must not exceed maxIncome" });
    }
    return eligibility;
  }).default({}),
});

export const updateSchemeSchema = createSchemeSchema.fork(
    [
        "title",
        "slug",
        "description",
        "ministry",
        "category"
    ],
    (schema) => schema.optional()
).prefs({ noDefaults: true }).min(1);

export const reviewSchemeSchema = Joi.object({
  eligibility: Joi.object({
    minAge: Joi.number().min(0),
    maxAge: Joi.number().min(0),
    minIncome: Joi.number().min(0),
    maxIncome: Joi.number().min(0),
    gender: Joi.string().valid("Male", "Female", "Other", "Any"),
    socialCategories: Joi.array().items(Joi.string().valid("General", "EWS", "OBC", "SC", "ST", "Any")),
    occupations: Joi.array().items(Joi.string()),
    states: Joi.array().items(Joi.string()),
    districts: Joi.array().items(Joi.string()),
    educationLevels: Joi.array().items(Joi.string()),
    disabilityRequired: Joi.boolean(),
    maritalStatus: Joi.string().valid("Single", "Married", "Widowed", "Divorced", "Any"),
  }).required(),
  requiredDocuments: Joi.array().items(Joi.string().trim()).default([]),
  exclusionCriteria: Joi.array().items(Joi.string().trim()).default([]),
  officialSources: Joi.array().items(
    Joi.object({
      title: Joi.string().trim().required(),
      url: Joi.string().uri({ scheme: ["http", "https"] }).required(),
    })
  ).default([]),
  sourceReferences: Joi.array().items(
    Joi.object({
      documentId: Joi.string().pattern(/^[a-f\d]{24}$/i),
      title: Joi.string().trim().allow(""),
      page: Joi.number().integer().min(1),
      section: Joi.string().trim().allow(""),
    })
  ).default([]),
  reviewNotes: Joi.string().trim().max(2000).allow("").default(""),
}).required();

export const approvalSchemeSchema = Joi.object({
  approvalStatus: Joi.string().valid("approved", "rejected").required(),
  reviewNotes: Joi.string().trim().max(2000).allow("").default(""),
}).required();

export const searchSchemesQuerySchema = Joi.object({
  category: Joi.string().trim().max(100),
  ministry: Joi.string().trim().max(150),
  state: Joi.string().trim().max(100),
  district: Joi.string().trim().max(100),
  keyword: Joi.string().trim().max(150),
  page: Joi.number().integer().min(1),
  limit: Joi.number().integer().min(1).max(100),
});

export const schemeListQuerySchema = Joi.object({
  page: Joi.number().integer().min(1),
  limit: Joi.number().integer().min(1).max(100),
});