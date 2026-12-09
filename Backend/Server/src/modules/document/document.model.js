/**
 * document.model.js  (modules/document)
 *
 * Re-exports the canonical DocumentMetadata model and DocumentChunk model
 * from the ai module where they are defined.
 *
 * The real schema definitions live in:
 *   - src/modules/ai/document.model.js   (DocumentMetadata)
 *   - src/modules/ai/chunk.model.js      (DocumentChunk)
 */
export { DocumentMetadata } from "../ai/document.model.js";
export { DocumentChunk } from "../ai/chunk.model.js";
