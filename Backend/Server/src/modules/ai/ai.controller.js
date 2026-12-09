import { asyncHandler } from "../../utils/asyncHandler.js";
import { ApiResponse } from "../../utils/ApiResponse.js";
import { answerCitizenQuestion } from "./rag.service.js";
import { runCitizenAgent } from "./agent.service.js";
import { answerQuestionFromPDF } from "./pdf-chat.service.js";
import { User } from "../user/user.model.js";
import { ApiError } from "../../utils/ApiError.js";
import {
  uploadDocumentService,
  getDocumentsService,
  getDocumentStatusService,
  getDocumentChunksService,
  reindexDocumentService,
  deleteDocumentService,
  retryDocumentVectorCleanupService,
} from "./document.service.js";


export const askAIController = asyncHandler(async (req, res) => {
  const { question, schemeId, documentId } = req.body;

  const result = await answerCitizenQuestion({
    question,
    schemeId,
    documentId,
  });

  return res.status(200).json(
    new ApiResponse(
      200,
      result,
      "AI answer generated successfully"
    )
  );
});

export const agentController = asyncHandler(async (req, res) => {
  const { question, schemeId, conversationId } = req.body;

  const user = await User.findById(req.user._id);
  if (!user) {
    throw new ApiError(404, "User not found");
  }

  const result = await runCitizenAgent({
    user,
    question,
    schemeId,
    conversationId,
  });

  return res.status(200).json(
    new ApiResponse(
      200,
      result,
      "Agent response generated successfully"
    )
  );
});

/**
 * Authenticated Chat Controller (POST /api/v1/ai/chat)
 * Supports multi-turn agentic conversations with structured response format.
 */
export const chatController = asyncHandler(async (req, res) => {
  const { message, question, schemeId, conversationId } = req.body;
  const userQuery = message || question;

  if (!userQuery) {
    throw new ApiError(400, "Message or question parameter is required.");
  }

  const user = await User.findById(req.user._id);
  if (!user) {
    throw new ApiError(404, "Authenticated user profile not found.");
  }

  const result = await runCitizenAgent({
    user,
    question: userQuery,
    schemeId,
    conversationId,
  });

  const responsePayload = {
    message: result.answer || "No text explanation produced.",
    sources: result.results?.sources || [],
    scheme: result.results?.schemes?.[0] || null,
    eligibility: result.results?.eligibility?.[0] || null,
    conversationId: result.conversationId,
    aiExplanationAvailable: result.aiExplanationAvailable !== false,
  };

  return res.status(200).json(
    new ApiResponse(
      200,
      responsePayload,
      "Chat message processed successfully"
    )
  );
});

export const pdfChatController = asyncHandler(async (req, res) => {
  const result = await answerQuestionFromPDF({
    file: req.file,
    question: req.body.message || req.body.question,
  });

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        message: result.answer,
        sources: result.sources,
        pageCount: result.pageCount,
        ocrRequired: result.ocrRequired,
        aiExplanationAvailable: result.aiExplanationAvailable,
        statusMessage: result.statusMessage,
      },
      "PDF question answered using extracted text"
    )
  );
});

/* --------------------------------------------------------------------------- */
/* DOCUMENT INGESTION CONTROLLERS (ADMIN / AUTHENTICATED)                    */
/* --------------------------------------------------------------------------- */

export const uploadDocumentController = asyncHandler(async (req, res) => {
  const { title, schemeId, documentType } = req.body;

  const result = await uploadDocumentService({
    file: req.file,
    title,
    schemeId,
    documentType,
    userId: req.user._id,
  });

  // Asynchronous ingestion: returns HTTP 202 Accepted
  return res.status(202).json(
    new ApiResponse(
      202,
      result,
      "Document upload accepted for background ingestion"
    )
  );
});

export const getDocumentsController = asyncHandler(async (req, res) => {
  const { schemeId } = req.validatedQuery;
  const documents = await getDocumentsService({ schemeId });

  return res.status(200).json(
    new ApiResponse(
      200,
      documents,
      "Document metadata list fetched successfully"
    )
  );
});

export const getDocumentStatusController = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const documentStatus = await getDocumentStatusService(id, req.user);

  return res.status(200).json(
    new ApiResponse(
      200,
      documentStatus,
      "Document status fetched successfully"
    )
  );
});

export const reindexDocumentController = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const result = await reindexDocumentService(id);

  return res.status(202).json(
    new ApiResponse(
      202,
      result,
      "Document re-indexing triggered successfully"
    )
  );
});

export const deleteDocumentController = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const result = await deleteDocumentService(id);

  return res.status(200).json(
    new ApiResponse(
      200,
      result,
      "Document deleted successfully"
    )
  );
});

export const retryDocumentVectorCleanupController = asyncHandler(async (req, res) => {
  const result = await retryDocumentVectorCleanupService(req.params.id);
  return res.status(200).json(
    new ApiResponse(200, result, "Document vector cleanup retried")
  );
});

export const getDocumentChunksController = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const result = await getDocumentChunksService(id);
  return res.status(200).json(new ApiResponse(200, result, 'Document chunks fetched successfully'));
});
