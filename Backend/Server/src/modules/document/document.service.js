/**
 * document.service.js  (modules/document)
 *
 * Re-exports all document ingestion service functions from the ai module.
 * The canonical implementations live in src/modules/ai/document.service.js.
 */
export {
    uploadDocumentService,
    getDocumentsService,
    getDocumentStatusService,
    getDocumentChunksService,
    reindexDocumentService,
    deleteDocumentService,
} from "../ai/document.service.js";
