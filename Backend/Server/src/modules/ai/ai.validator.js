import Joi from "joi";

const objectId = Joi.string().hex().length(24);

export const askAISchema = Joi.object({
  question: Joi.string().trim().min(1).max(1000).required(),
  schemeId: objectId.optional(),
  documentId: objectId.optional(),
});

export const agentSchema = Joi.object({
  question: Joi.string().trim().min(1).max(1000).required(),
  schemeId: objectId.optional(),
  conversationId: objectId.optional(),
});

export const chatSchema = Joi.object({
  message: Joi.string().trim().min(1).max(1000),
  question: Joi.string().trim().min(1).max(1000),
  schemeId: objectId.optional(),
  conversationId: objectId.optional(),
}).or("message", "question");

export const pdfChatSchema = Joi.object({
  message: Joi.string().trim().min(1).max(1000),
  question: Joi.string().trim().min(1).max(1000),
}).or("message", "question");

export const documentListQuerySchema = Joi.object({
  schemeId: objectId.optional(),
});
