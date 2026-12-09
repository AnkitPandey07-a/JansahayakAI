import { Router } from "express";
import {
  askAIController,
  agentController,
  chatController,
  pdfChatController,
  uploadDocumentController,
  getDocumentsController,
  getDocumentStatusController,
  getDocumentChunksController,
  reindexDocumentController,
  deleteDocumentController,
  retryDocumentVectorCleanupController,
} from "./ai.controller.js";

import { verifyJWT } from "../../middlewares/auth.middleware.js";
import authorize from "../../middlewares/authorize.middleware.js";
import { ROLES } from "../../constants/roles.js";
import { aiRateLimiter, documentRateLimiter } from "../../middlewares/rateLimiter.middleware.js";
import { uploadDocument, uploadPDF } from "../../middlewares/upload.middleware.js";
import validate from "../../middlewares/validate.middleware.js";
import {
  askAISchema,
  agentSchema,
  chatSchema,
  pdfChatSchema,
  documentListQuerySchema,
} from "./ai.validator.js";

const router = Router();

// POST /api/v1/ai/chat — Authenticated Multi-Turn Citizen Assistance Chat
router.post(
  "/chat",
  verifyJWT,
  aiRateLimiter,
  validate(chatSchema),
  chatController
);

router.post(
  "/chat/pdf",
  verifyJWT,
  aiRateLimiter,
  uploadPDF.single("document"),
  validate(pdfChatSchema),
  pdfChatController
);

// POST /api/v1/ai/ask — RAG Question Answering Endpoint
router.post(
  "/ask",
  verifyJWT,
  aiRateLimiter,
  validate(askAISchema),
  askAIController
);

// POST /api/v1/ai/agent — Direct Agent Orchestrator Endpoint
router.post(
  "/agent",
  verifyJWT,
  aiRateLimiter,
  validate(agentSchema),
  agentController
);

/* --------------------------------------------------------------------------- */
/* DOCUMENT INGESTION ROUTES                                                  */
/* --------------------------------------------------------------------------- */

// POST /api/v1/ai/documents/upload — Upload PDF document for background ingestion
router.post(
  "/documents/upload",
  verifyJWT,
  authorize(ROLES.ADMIN),
  documentRateLimiter,
  uploadDocument.single("document"),
  uploadDocumentController
);

// GET /api/v1/ai/documents — List uploaded document metadata
router.get(
  "/documents",
  verifyJWT,
  authorize(ROLES.ADMIN),
  validate(documentListQuerySchema, "query"),
  getDocumentsController
);

// GET /api/v1/ai/documents/:id/status — Check ingestion status of a document
router.get(
  "/documents/:id/status",
  verifyJWT,
  getDocumentStatusController
);

// POST /api/v1/ai/documents/:id/reindex — Trigger document re-indexing
router.post(
  "/documents/:id/reindex",
  verifyJWT,
  authorize(ROLES.ADMIN),
  reindexDocumentController
);

// GET /api/v1/ai/documents/:id/chunks — View extracted chunks for a document
router.get(
  "/documents/:id/chunks",
  verifyJWT,
  authorize(ROLES.ADMIN),
  getDocumentChunksController
);

// DELETE /api/v1/ai/documents/:id — Delete document metadata and vector points
router.delete(
  "/documents/:id",
  verifyJWT,
  authorize(ROLES.ADMIN),
  deleteDocumentController
);

router.post(
  "/documents/:id/retry-vector-cleanup",
  verifyJWT,
  authorize(ROLES.ADMIN),
  retryDocumentVectorCleanupController
);

export default router;
