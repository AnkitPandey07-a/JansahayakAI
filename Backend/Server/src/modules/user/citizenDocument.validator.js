import Joi from "joi";

export const citizenDocumentUploadSchema = Joi.object({
  documentType: Joi.string().trim().max(100).required(),
  expiresAt: Joi.date().iso(),
});

export const correctExtractedFactsSchema = Joi.object({
  documentId: Joi.string().pattern(/^[a-f\d]{24}$/i).required(),
  facts: Joi.array().items(
    Joi.object({
      fieldName: Joi.string().trim().required(),
      value: Joi.alternatives().try(Joi.string().allow(""), Joi.number(), Joi.boolean()).allow(null),
      sourcePage: Joi.number().integer().min(1),
    })
  ).min(1).required(),
}).required();
