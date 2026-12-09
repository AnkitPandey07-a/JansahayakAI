import { asyncHandler } from "../../utils/asyncHandler.js";
import { ApiResponse } from "../../utils/ApiResponse.js";
import {
  uploadCitizenDocumentService,
  listCitizenDocumentsService,
  getCitizenDocumentService,
  deleteCitizenDocumentService,
  correctExtractedFactsService,
} from "./citizenDocument.service.js";

export const uploadCitizenDocumentController = asyncHandler(async (req, res) => {
  const document = await uploadCitizenDocumentService({
    file: req.file,
    ownerId: req.user._id,
    documentType: req.body.documentType,
    expiresAt: req.body.expiresAt,
  });
  return res.status(201).json(
    new ApiResponse(201, document, "Citizen document uploaded and processed")
  );
});

export const listCitizenDocumentsController = asyncHandler(async (req, res) => {
  const documents = await listCitizenDocumentsService(req.user._id);
  return res.status(200).json(
    new ApiResponse(200, documents, "Citizen documents fetched successfully")
  );
});

export const getCitizenDocumentController = asyncHandler(async (req, res) => {
  const document = await getCitizenDocumentService(req.user._id, req.params.id);
  return res.status(200).json(
    new ApiResponse(200, document, "Citizen document fetched successfully")
  );
});

export const deleteCitizenDocumentController = asyncHandler(async (req, res) => {
  const result = await deleteCitizenDocumentService(req.user._id, req.params.id);
  return res.status(200).json(
    new ApiResponse(200, result, "Citizen document deleted successfully")
  );
});

export const correctExtractedFactsController = asyncHandler(async (req, res) => {
  const document = await correctExtractedFactsService({
    ownerId: req.user._id,
    documentId: req.body.documentId,
    facts: req.body.facts,
  });
  return res.status(200).json(
    new ApiResponse(200, document, "Extracted facts corrected successfully")
  );
});
