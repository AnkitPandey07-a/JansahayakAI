/**
 * ingestion.worker.js
 *
 * Processes uploaded PDFs through extraction, chunking, embedding, and Qdrant indexing.
 */
import fs from "fs";
import { Worker } from "bullmq";
import path from "path";
import { createHash } from "crypto";
import { redisClient, isRedisConnected } from "../../config/redis.js";

// pdf-parse v2.x uses a class-based API: new PDFParse({ data }) → load() → getText()
import { PDFParse } from "pdf-parse";
import mammoth from "mammoth";

import { DocumentMetadata } from "./document.model.js";
import { DocumentChunk } from "./chunk.model.js";
import Scheme from "../scheme/scheme.model.js";
import { embedDocumentChunks, EMBEDDING_DIMENSION } from "./embedding.service.js";
import {
    deleteVectorsByDocumentId,
    indexDocumentChunksInQdrant,
} from "./vector.service.js";


const QUEUE_NAME = "document-ingestion";

// ─── Text helpers ────────────────────────────────────────────────────────────

/**
 * Normalises raw PDF text: collapses excess whitespace, trims, unifies line endings.
 */
export const cleanExtractedText = (rawText) => {
    if (!rawText || typeof rawText !== "string") return "";
    return rawText
        .replace(/\r\n/g, "\n")       // Windows → Unix
        .replace(/[ \t]+/g, " ")       // collapse horizontal whitespace
        .replace(/\n{3,}/g, "\n\n")    // max two consecutive blank lines
        .trim();
};

/**
 * Attempts to detect a section heading from a paragraph.
 * Returns the heading string or empty string.
 */
const detectSectionHeading = (paragraph) => {
    const trimmed = paragraph.trim();
    // Lines ≤ 80 chars, all uppercase or Title Case with no period at the end → likely a heading
    if (trimmed.length <= 80 && !trimmed.endsWith(".") && trimmed === trimmed.toUpperCase()) {
        return trimmed;
    }
    // Numbered sections like "1. Objectives" or "2.3 Benefits"
    const numbered = trimmed.match(/^(\d+\.[\d.]?\s+)([A-Z][^\n]{3,60})$/);
    if (numbered) return numbered[2].trim();
    return "";
};

/**
 * Splits cleaned text into overlapping chunks preserving paragraph boundaries.
 *
 * @param {string} text  - cleaned document text
 * @param {number} chunkSize  - target character limit per chunk
 * @param {number} overlap    - character overlap between consecutive chunks
 * @returns {Array<{text: string, section: string}>}
 */
export const chunkDocumentText = (text, chunkSize = 600, overlap = 80) => {
    if (!text || !text.trim()) return [];
    if (!Number.isInteger(chunkSize) || !Number.isInteger(overlap) ||
        chunkSize < 1 || overlap < 0 || overlap >= chunkSize) {
        throw new RangeError("Chunk size must be positive and overlap must be smaller than chunk size");
    }

    const paragraphs = text.split(/\n\n+/);
    const chunks = [];
    let currentChunk = "";
    let currentSection = "";
    const splitIntoChunks = (content, section) => {
        const parts = [];
        let start = 0;
        while (start < content.length) {
            let end = Math.min(start + chunkSize, content.length);
            if (end < content.length) {
                const boundary = Math.max(
                    content.lastIndexOf(" ", end),
                    content.lastIndexOf("\n", end)
                );
                const minimumAdvance = Math.max(overlap + 1, Math.floor(chunkSize / 2));
                if (boundary - start >= minimumAdvance) end = boundary;
            }
            parts.push({ text: content.slice(start, end).trim(), section });
            if (end === content.length) break;
            start = end - overlap;
        }
        return parts.filter((part) => part.text);
    };

    for (const para of paragraphs) {
        const trimmed = para.trim();
        if (!trimmed) continue;

        const heading = detectSectionHeading(trimmed);
        if (heading) {
            if (currentChunk) {
                chunks.push({ text: currentChunk.trim(), section: currentSection });
                currentChunk = "";
            }
            currentSection = heading;
        }

        let joined = currentChunk ? `${currentChunk}\n\n${trimmed}` : trimmed;

        if (joined.length <= chunkSize) {
            currentChunk = joined;
        } else {
            if (currentChunk) {
                const carryover = overlap ? currentChunk.slice(-overlap) : "";
                chunks.push({ text: currentChunk.trim(), section: currentSection });
            }

            if (trimmed.length > chunkSize) {
                // Hard-split long paragraphs by character window with overlap
                let start = 0;
                while (start < trimmed.length) {
                    const end = Math.min(start + chunkSize, trimmed.length);
                    chunks.push({ text: trimmed.slice(start, end).trim(), section: currentSection });
                    if (end === trimmed.length) break;
                    start = end - overlap;
                }
                currentChunk = "";
            } else {
                currentChunk = trimmed;
            }
        }
    }

    if (currentChunk.trim()) {
        chunks.push({ text: currentChunk.trim(), section: currentSection });
    }

    return chunks;
};

// ─── DOCX extraction ─────────────────────────────────────────────────────────

/**
 * Extracts plain text from a DOCX buffer using mammoth.
 * Preserves paragraph structure by joining with double newlines.
 */
const extractDocxText = async (dataBuffer) => {
    const result = await mammoth.extractRawText({ buffer: dataBuffer });
    if (result.messages && result.messages.length > 0) {
        const warnings = result.messages.filter((m) => m.type === "warning");
        if (warnings.length > 0) {
            console.warn(`[Ingestion] DOCX extraction warnings: ${warnings.map((w) => w.message).join("; ")}`);
        }
    }
    return result.value || "";
};

// ─── Core task ───────────────────────────────────────────────────────────────

/**
 * Processes one document:
 *   1. Read PDF from disk
 *   2. Extract text with pdf-parse
 *   3. Clean + chunk the text
 *   4. Persist chunks to MongoDB and vectors to Qdrant
 *   5. Update DocumentMetadata.status → "completed"
 *
 * On any failure the document is marked "failed" with an error message.
 */
export const processDocumentTask = async (jobData) => {
    const { documentId } = jobData;
    if (!documentId) throw new Error("documentId missing in job data");

    const doc = await DocumentMetadata.findById(documentId);
    if (!doc) throw new Error(`DocumentMetadata not found: ${documentId}`);
    if (doc.isDeleted) {
        return { status: "deleted", chunkCount: 0 };
    }
    const jobVersion = jobData.version == null ? Number(doc.version) : Number(jobData.version);
    if (jobVersion !== Number(doc.version)) {
        return { status: "superseded", chunkCount: doc.chunkCount };
    }

    const assertCurrentVersion = async () => {
        const current = await DocumentMetadata.findById(doc._id);
        if (!current || Number(current.version) !== jobVersion) {
            const error = new Error("Document ingestion job was superseded");
            error.code = "DOCUMENT_JOB_SUPERSEDED";
            throw error;
        }
    };

    try {
        // ── 1. Mark processing ───────────────────────────────────────────────
        doc.status = "processing";
        doc.error = null;
        await assertCurrentVersion();
        await doc.save();

        // ── Fast-path retry check: If valid embeddings already exist in MongoDB for all chunks, skip extraction & embedding
        const existingChunks = await DocumentChunk.find({ documentId: doc._id }).select("+embedding");
        const allEmbedded =
            existingChunks.length > 0 &&
            existingChunks.every(
                (c) =>
                    Array.isArray(c.embedding) &&
                    c.embedding.length === EMBEDDING_DIMENSION &&
                    c.embeddingStatus === "completed"
            );

        if (allEmbedded) {
            console.log(
                `[Ingestion] Document ${documentId} already has ${existingChunks.length} embedded chunks. Proceeding directly to Qdrant vector indexing...`
            );
            await assertCurrentVersion();
            await deleteVectorsByDocumentId(String(doc._id));
            const indexResult = await indexDocumentChunksInQdrant(existingChunks, doc);

            await assertCurrentVersion();
            doc.status = "completed";
            doc.chunkCount = existingChunks.length;
            doc.error = null;
            await doc.save();

            console.log(
                `[Ingestion] Document ${documentId} → completed (indexed ${indexResult.indexedCount} vectors in Qdrant).`
            );
            return { status: "completed", chunkCount: existingChunks.length, vectorizedCount: indexResult.indexedCount };
        }

        // ── 2. Verify file ───────────────────────────────────────────────────
        if (!fs.existsSync(doc.fileUrl)) {
            throw new Error(`File not found at path: ${doc.fileUrl}`);
        }

        const dataBuffer = fs.readFileSync(doc.fileUrl);
        if (dataBuffer.length === 0) {
            throw new Error("Uploaded file is empty (0 bytes)");
        }

        // ── 3. Extract text (branch on file type) ───────────────────────────
        let rawText = "";
        let numPages = 0;
        const fileExt = path.extname(doc.fileUrl).toLowerCase();
        const isDocx = fileExt === ".docx" ||
            doc.mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
        const isPdf = fileExt === ".pdf" || doc.mimeType?.includes("pdf");
        try {
            if (isDocx) {
                rawText = await extractDocxText(dataBuffer);
                numPages = 1;
            } else if (isPdf) {
                const parser = new PDFParse({ data: dataBuffer });
                try {
                    await parser.load();
                    const textResult = await parser.getText();
                    rawText = textResult.text || "";
                    numPages = textResult.total || 0;
                } finally {
                    await parser.destroy();
                }
            } else {
                throw new Error(`Unsupported document format: ${fileExt || doc.mimeType}`);
            }
        } catch (parseErr) {
            throw new Error(`Text extraction failed (${isDocx ? "DOCX" : "PDF"}): ${parseErr.message}`);
        }

        const cleanedText = cleanExtractedText(rawText);

        // ── 4. Guard: empty / image-only documents ───────────────────────────
        if (!cleanedText || cleanedText.length < 50) {
            await assertCurrentVersion();
            await deleteVectorsByDocumentId(String(doc._id));
            await DocumentChunk.deleteMany({ documentId: doc._id });
            doc.status = "ocr_required";
            doc.error = isDocx
                ? "Extracted text is empty or too short — DOCX may contain only images or be corrupted."
                : "Extracted text is empty or too short — PDF may be an image scan requiring OCR.";
            await assertCurrentVersion();
            await doc.save();
            console.warn(`[Ingestion] Document ${documentId} → ocr_required (${cleanedText.length} chars)`);
            return { status: "ocr_required", chunkCount: 0 };
        }

        console.log(
            `[Ingestion] Document ${documentId} extracted ${cleanedText.length} chars, ` +
            `${numPages} page(s) [${isDocx ? "DOCX" : "PDF"}].`
        );

        // ── 5. Chunk ─────────────────────────────────────────────────────────
        const chunkResults = chunkDocumentText(cleanedText, 600, 80);

        if (chunkResults.length === 0) {
            throw new Error("Text chunking produced zero chunks — this is unexpected.");
        }

        // ── 6. Delete any pre-existing chunks for this document (re-index) ───
        await assertCurrentVersion();
        await deleteVectorsByDocumentId(String(doc._id));
        await DocumentChunk.deleteMany({ documentId: doc._id });

        // ── 7. Persist chunks to MongoDB ─────────────────────────────────────
        let schemeTitle = doc.title || "";
        if (doc.schemeId) {
            try {
                const scheme = await Scheme.findById(doc.schemeId).select("title");
                if (scheme?.title) schemeTitle = scheme.title;
            } catch (error) {
                console.warn(`[Ingestion] Could not fetch scheme title: ${error.message}`);
            }
        }
        const chunkDocs = chunkResults.map((chunk, idx) => ({
            documentId: doc._id,
            schemeId:   doc.schemeId || null,
            schemeTitle,
            chunkIndex: idx,
            section:    chunk.section || `Chunk ${idx + 1}`,
            text:       chunk.text,
            charCount:  chunk.text.length,
            vectorized: false,  // Phase 3 will flip this to true
        }));

        const insertedChunks = await DocumentChunk.insertMany(chunkDocs, { ordered: true });

        // ── 8. Generate OpenAI Embeddings for chunks (Phase 4B) ──────────────
        console.log(
            `[Ingestion] Generating embeddings for ${insertedChunks.length} chunk(s) of document ${documentId}...`
        );
        const embedResult = await embedDocumentChunks(insertedChunks);
        console.log(
            `[Ingestion] Document ${documentId} embeddings complete: ` +
            `${embedResult.embeddedCount} embedded, ${embedResult.skippedCount} skipped.`
        );

        // ── 9. Upsert vectors into Qdrant & mark vectorized in MongoDB (Phase 4C) ──
        await assertCurrentVersion();
        const chunksWithEmbeddings = await DocumentChunk.find({ documentId: doc._id }).select("+embedding");
        const indexResult = await indexDocumentChunksInQdrant(chunksWithEmbeddings, doc);

        // ── 10. Mark document fully completed only after successful Qdrant indexing ─
        await assertCurrentVersion();
        doc.status = "completed";
        doc.chunkCount = insertedChunks.length;
        doc.error = null;
        await doc.save();

        console.log(
            `[Ingestion] Document ${documentId} → completed. ` +
            `Stored ${chunkDocs.length} chunks in MongoDB.`
        );

        return {
            status: "completed",
            chunkCount: chunkDocs.length,
            embeddedCount: embedResult.embeddedCount,
            vectorizedCount: indexResult.indexedCount,
        };

    } catch (error) {
        if (error?.code === "DOCUMENT_JOB_SUPERSEDED") {
            return { status: "superseded", chunkCount: doc.chunkCount };
        }
        console.error(`[Ingestion] Failed for document ${documentId}: ${error.message}`);
        try {
            await deleteVectorsByDocumentId(String(doc._id));
        } catch (cleanupError) {
            console.error(`[Ingestion] Could not clear partial vectors for ${documentId}: ${cleanupError.message}`);
        }
        doc.status = "failed";
        doc.error = error.message;
        await doc.save();
        throw error;
    }
};

const deterministicPointId = (documentId, chunkIndex) => {
    const hash = createHash("sha256")
        .update(`${documentId}:${chunkIndex}`)
        .digest()
        .subarray(0, 16);
    hash[6] = (hash[6] & 0x0f) | 0x40;
    hash[8] = (hash[8] & 0x3f) | 0x80;
    const hex = hash.toString("hex");
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
};

// ─── BullMQ Worker (only if Redis is available) ───────────────────────────────

let worker = null;

const startWorker = () => {
    if (!redisClient || !isRedisConnected || worker) return;
    try {
        worker = new Worker(
            QUEUE_NAME,
            async (job) => processDocumentTask(job.data),
            {
                connection: redisClient,
                concurrency: 2,         // process up to 2 documents simultaneously
            }
        );

        worker.on("completed", (job, result) => {
            console.log(
                `[BullMQ] Job ${job.id} completed — ` +
                `status=${result.status}, chunks=${result.chunkCount}`
            );
        });

        worker.on("failed", (job, err) => {
            console.error(`[BullMQ] Job ${job?.id} failed: ${err.message}`);
        });

        worker.on("error", (err) => {
            console.warn(`[BullMQ] Worker connection warning: ${err.message}`);
        });

        console.log("[BullMQ] Ingestion worker started.");
    } catch (err) {
        console.error(`[BullMQ] Worker initialization failed: ${err.message}`);
    }
};

redisClient?.on("ready", startWorker);
startWorker();

export { worker };
