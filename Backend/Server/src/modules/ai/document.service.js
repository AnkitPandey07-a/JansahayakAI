/**
 * document.service.js  (ai module)
 *
 * Business logic for PDF metadata, queueing, indexing, and deletion.
 */
import { DocumentMetadata } from "./document.model.js";
import { DocumentChunk } from "./chunk.model.js";
import { addIngestionJob } from "./ingestion.queue.js";
import { deleteVectorsByDocumentId } from "./vector.service.js";
import { ApiError } from "../../utils/ApiError.js";
import Scheme from "../scheme/scheme.model.js";
import fs from "fs";
import { createHash } from "crypto";
import mongoose from "mongoose";
import { ROLES } from "../../constants/roles.js";

// ── Upload ─────────────────────────────────────────────────────────────────

/**
 * Register an uploaded PDF and enqueue a BullMQ ingestion job.
 *
 * @param {Object} params
 * @param {Express.Multer.File} params.file     - uploaded file (from multer)
 * @param {string}              params.title    - human-readable document title
 * @param {string}              params.schemeId - (required) existing Scheme ObjectId
 * @param {string}              params.documentType
 * @param {string}              params.userId   - uploader's User ObjectId
 * @returns {Promise<Object>}
 */
export const uploadDocumentService = async ({ file, title, schemeId, documentType, userId }) => {
    if (!file) {
        throw new ApiError(400, "A PDF or DOCX file is required for upload.");
    }

    if (!schemeId || !mongoose.Types.ObjectId.isValid(schemeId)) {
        removeUploadedFile(file);
        throw new ApiError(400, "schemeId is required. Every document must be associated with a scheme.");
    }

    if (documentType && !["PDF", "DOCX", "Guideline", "FAQ", "Notification", "Circular", "Rules", "Other"].includes(documentType)) {
        removeUploadedFile(file);
        throw new ApiError(400, "Unsupported document type.");
    }

    if (title && (typeof title !== "string" || title.trim().length > 200)) {
        removeUploadedFile(file);
        throw new ApiError(400, "Document title must be 200 characters or fewer.");
    }

    let scheme;
    try {
        scheme = await Scheme.findOne({
            _id: schemeId,
            isDeleted: false,
            status: "Active",
            isActive: true,
        });
    } catch (error) {
        removeUploadedFile(file);
        throw error;
    }
    if (!scheme) {
        removeUploadedFile(file);
        throw new ApiError(404, `Scheme not found: ${schemeId}`);
    }

    // Use scheme title as the document title if none provided
    const docTitle = (title && title.trim()) ? title.trim() : scheme.title;

    // Guard: reject zero-byte uploads
    if (file.size === 0) {
        // Clean up the uploaded file
        removeUploadedFile(file);
        throw new ApiError(400, "Uploaded file is empty (0 bytes).");
    }

    const isDocx = file.mimetype === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
        file.originalname.toLowerCase().endsWith(".docx");
    const resolvedDocumentType = documentType || (isDocx ? "DOCX" : "PDF");

    try {
        if (!isDocx) {
            const pdfHeader = Buffer.alloc(5);
            const descriptor = fs.openSync(file.path, "r");
            try {
                fs.readSync(descriptor, pdfHeader, 0, pdfHeader.length, 0);
            } finally {
                fs.closeSync(descriptor);
            }
            if (pdfHeader.toString("ascii") !== "%PDF-") {
                throw new ApiError(400, "Uploaded file is not a valid PDF.");
            }
        }

        const fileHash = createHash("sha256").update(fs.readFileSync(file.path)).digest("hex");
        const uploadKey = `${scheme._id}:${fileHash}`;
        if (await DocumentMetadata.exists({ uploadKey })) {
            throw new ApiError(409, "This PDF has already been uploaded for the selected scheme.");
        }

        return await createAndQueueDocument({
            file,
            title: docTitle,
            documentType: resolvedDocumentType,
            userId,
            scheme,
            fileHash,
            uploadKey,
        });
    } catch (error) {
        removeUploadedFile(file);
        throw error;
    }
};

const createAndQueueDocument = async ({ file, title, documentType, userId, scheme, fileHash, uploadKey }) => {
    let document;
    try {
        document = await DocumentMetadata.create({
            schemeId:     scheme._id,
            title,
            fileName:     file.filename,
            originalName: file.originalname,
            fileUrl:      file.path,
            fileSize:     file.size,
            fileHash,
            uploadKey,
            mimeType:     file.mimetype,
            documentType,
            status:       "pending",
            uploadedBy:   userId,
        });

        const { jobId, queueType } = await addIngestionJob({
            documentId: String(document._id),
            version: document.version,
        });

        return {
            _id:           String(document._id),
            documentId:    String(document._id),
            schemeId:      { _id: String(scheme._id), title: scheme.title },
            schemeTitle:   scheme.title,
            title:         document.title,
            originalName:  file.originalname,
            fileSize:      file.size,
            mimeType:      file.mimetype,
            documentType:  document.documentType,
            status:        "pending",
            chunkCount:    0,
            createdAt:     document.createdAt,
            jobId,
            queueType,
            message:
                "Document upload accepted. Background extraction and chunking started. " +
                "Poll GET /documents/:id/status for completion.",
        };
    } catch (error) {
        if (document) await DocumentMetadata.findByIdAndDelete(document._id);
        removeUploadedFile(file);
        if (error?.code === 11000) {
            throw new ApiError(409, "This PDF has already been uploaded for the selected scheme.");
        }
        throw error;
    }
};

// ── List ──────────────────────────────────────────────────────────────────

/**
 * Lists document metadata, optionally filtered by schemeId.
 */
export const getDocumentsService = async (filter = {}) => {
    const query = { isDeleted: { $ne: true } };
    if (filter.schemeId) {
        if (!mongoose.Types.ObjectId.isValid(filter.schemeId)) {
            throw new ApiError(400, "Invalid scheme ID");
        }
        query.schemeId = filter.schemeId;
    }
    return await DocumentMetadata.find(query)
        .select("-fileUrl -fileHash -uploadKey")
        .populate("schemeId", "title category")
        .populate("uploadedBy", "fullName email")
        .sort({ createdAt: -1 });
};

// ── Status ─────────────────────────────────────────────────────────────────

/**
 * Returns current status and metadata for one document.
 */
export const getDocumentStatusService = async (documentId, user) => {
    assertValidDocumentId(documentId);
    const doc = await DocumentMetadata.findById(documentId)
        .select("-fileUrl -fileHash -uploadKey")
        .populate("schemeId", "title category ministry")
        .populate("uploadedBy", "fullName email");
    if (!doc || doc.isDeleted) {
        throw new ApiError(404, "Document not found.");
    }
    const uploaderId = doc.uploadedBy?._id || doc.uploadedBy;
    if (user?.role !== ROLES.ADMIN && String(uploaderId) !== String(user?._id)) {
        throw new ApiError(403, "You are not authorized to view this document.");
    }
    return doc;
};

// ── Chunks ─────────────────────────────────────────────────────────────────

/**
 * Returns all stored text chunks for a given document.
 */
export const getDocumentChunksService = async (documentId) => {
    assertValidDocumentId(documentId);
    const doc = await DocumentMetadata.findById(documentId);
    if (!doc || doc.isDeleted) {
        throw new ApiError(404, "Document not found.");
    }

    const chunks = await DocumentChunk.find({ documentId })
        .sort({ chunkIndex: 1 })
        .select("chunkIndex section text charCount vectorized vectorizedAt embeddingStatus embeddedAt");

    return {
        documentId: String(doc._id),
        title:      doc.title,
        status:     doc.status,
        chunkCount: doc.chunkCount,
        chunks,
    };
};

// ── Re-index ──────────────────────────────────────────────────────────────

/**
 * Resets a document to pending and re-enqueues the ingestion job.
 * Deletes any previously stored chunks so the worker starts fresh.
 */
export const reindexDocumentService = async (documentId) => {
    assertValidDocumentId(documentId);
    const doc = await DocumentMetadata.findById(documentId);
    if (!doc || doc.isDeleted) {
        throw new ApiError(404, "Document not found.");
    }

    // 1. Delete vector points from Qdrant
    await deleteVectorsByDocumentId(doc._id);

    // 2. Remove old chunks from MongoDB
    const deleted = await DocumentChunk.deleteMany({ documentId: doc._id });
    console.log(`[Reindex] Removed ${deleted.deletedCount} old chunks and Qdrant points for document ${documentId}`);

    doc.status  = "pending";
    doc.error   = null;
    doc.chunkCount = 0;
    doc.version += 1;
    await doc.save();

    const { jobId, queueType } = await addIngestionJob({
        documentId: String(doc._id),
        version: doc.version,
    }).catch(async () => {
        doc.status = "failed";
        doc.error = "Unable to enqueue document for re-indexing.";
        await doc.save();
        throw new ApiError(503, "Unable to enqueue document for re-indexing.");
    });

    return {
        documentId: String(doc._id),
        version:    doc.version,
        status:     "pending",
        jobId,
        queueType,
        message: "Re-indexing started. Old chunks deleted, new extraction job queued.",
    };
};

// ── Delete ─────────────────────────────────────────────────────────────────

/**
 * Deletes document metadata, all associated chunks, and the local file.
 */
export const deleteDocumentService = async (documentId) => {
    assertValidDocumentId(documentId);
    const doc = await DocumentMetadata.findById(documentId);
    if (!doc) {
        throw new ApiError(404, "Document not found.");
    }

    if (!doc.isDeleted) {
        doc.isDeleted = true;
        doc.status = "deleted";
        doc.version += 1;
        doc.vectorCleanupStatus = "pending";
        await doc.save();

        await DocumentChunk.deleteMany({ documentId: doc._id });
        if (doc.fileUrl && fs.existsSync(doc.fileUrl)) {
            fs.unlinkSync(doc.fileUrl);
        }
    }

    try {
        await deleteVectorsByDocumentId(String(doc._id));
        doc.vectorCleanupStatus = "completed";
        await doc.save();
    } catch (error) {
        doc.vectorCleanupStatus = "pending";
        await doc.save();
        console.warn(`[Document cleanup] Qdrant cleanup pending for document ${doc._id}.`);
    }

    return {
        message: "Document deleted successfully.",
        documentId: String(doc._id),
        vectorCleanupStatus: doc.vectorCleanupStatus,
    };
};

export const retryDocumentVectorCleanupService = async (documentId) => {
    const result = await deleteDocumentService(documentId);
    return {
        ...result,
        message: "Document vector cleanup retried.",
    };
};

const assertValidDocumentId = (documentId) => {
    if (!mongoose.Types.ObjectId.isValid(documentId)) {
        throw new ApiError(400, "Invalid document ID");
    }
};

const removeUploadedFile = (file) => {
    if (file?.path && fs.existsSync(file.path)) {
        fs.unlinkSync(file.path);
    }
};
