import Joi from "joi";

export const createGrievanceSchema = Joi.object({
  schemeId: Joi.string().hex().length(24).allow(null, ""),
  title: Joi.string().trim().min(5).max(150).required(),
  description: Joi.string().trim().min(10).required(),
  category: Joi.string()
    .valid(
      "Eligibility Discrepancy",
      "Document Issue",
      "Application Delay",
      "Benefit Non-Receipt",
      "Technical Issue",
      "General Complaint",
      "Other"
    )
    .default("General Complaint"),
});

export const updateGrievanceStatusSchema = Joi.object({
  status: Joi.string()
    .valid("pending", "under_review", "resolved", "rejected")
    .required(),
  adminResponse: Joi.string().trim().allow(null, ""),
});

export const grievanceFilterSchema = Joi.object({
  status: Joi.string().valid("pending", "under_review", "resolved", "rejected"),
  category: Joi.string().valid(
    "Eligibility Discrepancy",
    "Document Issue",
    "Application Delay",
    "Benefit Non-Receipt",
    "Technical Issue",
    "General Complaint",
    "Other"
  ),
});
