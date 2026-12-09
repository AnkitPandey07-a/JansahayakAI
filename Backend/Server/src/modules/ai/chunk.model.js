/**
 * DocumentChunk model — stores extracted text chunks from ingested PDFs.
 *
 * Extracted PDF chunks persisted in MongoDB and indexed in Qdrant.
 */
import mongoose from "mongoose";

const documentChunkSchema = new mongoose.Schema(
    {
        documentId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "DocumentMetadata",
            required: true,
            index: true,
        },

        schemeId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Scheme",
            default: null,
            index: true,
        },

        schemeTitle: {
            type: String,
            trim: true,
            default: "",
        },

        chunkIndex: {
            type: Number,
            required: true,
        },

        // Section label derived from heading detection or sequential position
        section: {
            type: String,
            trim: true,
            default: "",
        },

        text: {
            type: String,
            required: true,
        },

        charCount: {
            type: Number,
            default: 0,
        },

        // Phase 4B: OpenAI text-embedding-3-small (1536 float values)
        // select: false prevents returning heavy vectors unless explicitly selected with .select('+embedding')
        embedding: {
            type: [Number],
            default: undefined,
            select: false,
        },

        embeddingStatus: {
            type: String,
            enum: ["pending", "completed", "failed"],
            default: "pending",
            index: true,
        },

        embeddedAt: {
            type: Date,
            default: null,
        },

        // Phase 4C: will be set to true after Qdrant upsert
        vectorized: {
            type: Boolean,
            default: false,
            index: true,
        },

        vectorizedAt: {
            type: Date,
            default: null,
        },
    },
    {
        timestamps: true,
        versionKey: false,
    }
);

// Compound index for efficient lookup of all chunks for a document
documentChunkSchema.index({ documentId: 1, chunkIndex: 1 });

export const DocumentChunk = mongoose.model("DocumentChunk", documentChunkSchema);
