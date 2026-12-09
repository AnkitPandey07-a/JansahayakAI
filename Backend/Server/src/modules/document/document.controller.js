/**
 * document.controller.js  (modules/document)
 *
 * Re-exports document-related controllers from the ai module.
 * All routes are currently served via /api/v1/ai/documents/*.
 */
export {
    uploadDocumentController,
    getDocumentsController,
    getDocumentStatusController,
    getDocumentChunksController,
    reindexDocumentController,
    deleteDocumentController,
} from "../ai/ai.controller.js";
