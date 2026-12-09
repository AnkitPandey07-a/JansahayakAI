/**
 * embedding.service.js
 *
 * Provides embedding generation for the JanSahayak RAG pipeline.
 *
 * Provider selection (resolved once at module load, after dotenv has run):
 *
 *   EMBEDDING_PROVIDER=local   → Xenova/@xenova/transformers (default)
 *   EMBEDDING_PROVIDER=openai  → OpenAI embeddings API (requires OPENAI_API_KEY)
 *
 * When EMBEDDING_PROVIDER is not set, the provider is inferred from
 * EMBEDDING_MODEL: any model that starts with "Xenova/" uses the local path.
 *
 * E5 prefix convention (multilingual-e5-small and similar):
 *   - Passage / document embeddings: "passage: <text>"
 *   - Query embeddings:              "query: <text>"
 */

import OpenAI from "openai";
import { ApiError } from "../../utils/ApiError.js";
import { DocumentChunk } from "./chunk.model.js";

// ─── Provider / dimension resolution ─────────────────────────────────────────
//
// These values are intentionally computed at module-evaluation time so that
// the rest of the codebase can import EMBEDDING_DIMENSION as a plain constant.
// dotenv / dotenvx must be loaded *before* this module is imported (the app
// bootstrap and the vitest setup both ensure this via the dotenvx plugin).

export const EMBEDDING_MODEL =
  (process.env.EMBEDDING_MODEL || "text-embedding-3-small").trim();

/**
 * Whether the local Xenova/@xenova/transformers pipeline is the active provider.
 * True when EMBEDDING_PROVIDER=local OR the model name starts with "Xenova/".
 */
export const usesLocalModel =
  process.env.EMBEDDING_PROVIDER?.trim().toLowerCase() === "local" ||
  EMBEDDING_MODEL.startsWith("Xenova/");

/**
 * Active embedding dimension.  Resolved from env; defaults to 384 for local
 * models and 1536 for OpenAI.  Any explicit EMBEDDING_DIMENSION value takes
 * precedence over both defaults.
 */
export const EMBEDDING_DIMENSION = (() => {
  const raw = process.env.EMBEDDING_DIMENSION?.trim();
  if (raw) {
    const parsed = Number(raw);
    if (!Number.isInteger(parsed) || parsed < 1) {
      throw new Error(
        `EMBEDDING_DIMENSION must be a positive integer, got: "${raw}"`
      );
    }
    return parsed;
  }
  return usesLocalModel ? 384 : 1536;
})();

// ─── Startup guard ────────────────────────────────────────────────────────────
//
// Fail fast with a clear, provider-specific error if the configuration is
// structurally invalid.  This runs synchronously at import time so the problem
// is surfaced before the first request arrives.

if (!usesLocalModel) {
  // OpenAI provider requires OPENAI_API_KEY.
  const openaiKey = process.env.OPENAI_API_KEY?.trim();
  if (
    !openaiKey ||
    openaiKey === "your_openai_api_key_here" ||
    openaiKey.startsWith("invalid")
  ) {
    // Only hard-fail in production; in development/test emit a warning so
    // unit tests that mock the embedding layer can still run.
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "Embedding provider is set to OpenAI but OPENAI_API_KEY is missing or invalid. " +
        "Set OPENAI_API_KEY, or switch to the local provider by setting " +
        "EMBEDDING_PROVIDER=local and EMBEDDING_MODEL=Xenova/multilingual-e5-small."
      );
    }
  }
}

// ─── Local model (Xenova/@xenova/transformers) ────────────────────────────────

let _extractorPromise = null;

const getExtractor = async () => {
  if (!_extractorPromise) {
    _extractorPromise = import("@xenova/transformers")
      .then(({ pipeline }) => pipeline("feature-extraction", EMBEDDING_MODEL))
      .catch((error) => {
        _extractorPromise = null; // allow retry on next call
        throw error;
      });
  }
  return _extractorPromise;
};

/**
 * Returns the correct E5 prefix for the given embedding type.
 * Models in the multilingual-e5 family require "passage: " for documents
 * and "query: " for queries.  Other Xenova models are passed through unchanged.
 */
const applyE5Prefix = (text, type) => {
  if (!EMBEDDING_MODEL.toLowerCase().includes("e5")) return text;
  const prefix = type === "passage" ? "passage: " : "query: ";
  return prefix + text;
};

const runLocalEmbedding = async (text, type) => {
  const extractor = await getExtractor();
  const prefixed = applyE5Prefix(text, type);
  const output = await extractor(prefixed, { pooling: "mean", normalize: true });
  const embedding = Array.from(output.data);
  if (embedding.length !== EMBEDDING_DIMENSION) {
    throw new Error(
      `Local model '${EMBEDDING_MODEL}' produced a ${embedding.length}-dimensional vector ` +
      `but EMBEDDING_DIMENSION is set to ${EMBEDDING_DIMENSION}. ` +
      `Update EMBEDDING_DIMENSION in .env to match the model output.`
    );
  }
  return embedding;
};

// ─── OpenAI provider ──────────────────────────────────────────────────────────

const getOpenAIEmbeddingClient = () => {
  // The embedding service uses OPENAI_API_KEY (not GROQ_API_KEY).
  // GROQ_API_KEY is used by the LLM chat completion path in ai.service.js.
  const key = process.env.OPENAI_API_KEY?.trim();
  if (
    !key ||
    key === "your_openai_api_key_here" ||
    key.startsWith("invalid")
  ) {
    return null;
  }
  return new OpenAI({ apiKey: key });
};

const callOpenAIWithRetry = async (client, input, maxRetries = 3) => {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await client.embeddings.create({ model: EMBEDDING_MODEL, input });
    } catch (error) {
      const isRetryable =
        error?.status === 429 || (error?.status >= 500 && error?.status < 600);
      if (!isRetryable || attempt === maxRetries) throw error;
      const delay = Math.pow(2, attempt) * 500 + Math.random() * 250;
      console.warn(
        `[Embedding] OpenAI ${error.status === 429 ? "rate limit" : "server error"} ` +
        `on attempt ${attempt}; retrying in ${Math.round(delay)}ms.`
      );
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
};

// ─── Test-mode deterministic fallback ─────────────────────────────────────────

/**
 * Feature-hashed unit-test vector.  Used only when NODE_ENV === "test" so that
 * test suites do not need a live model or OpenAI key.
 * The output is deterministic for a given input string and dimension.
 */
export const generateTestVector = (text, dim = EMBEDDING_DIMENSION) => {
  const vector = new Array(dim).fill(0);
  const input = String(text || "").toLowerCase();
  for (let i = 0; i < input.length; i++) {
    const index = (input.charCodeAt(i) * (i + 1)) % dim;
    vector[index] += 1;
  }
  const norm =
    Math.sqrt(vector.reduce((sum, v) => sum + v * v, 0)) || 1;
  return vector.map((v) => v / norm);
};

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Generates a single embedding vector for the given text.
 *
 * @param {string} text  Input text.
 * @param {"query"|"passage"} [type="query"]
 *   Controls the E5 prefix ("query: " vs "passage: ") for local models.
 *   For OpenAI this parameter has no effect.
 * @returns {Promise<number[]>} Float vector of length EMBEDDING_DIMENSION.
 */
export const generateEmbedding = async (text, type = "query") => {
  const input = String(text || "").trim();
  if (!input) {
    throw new ApiError(400, "Text is required to generate an embedding");
  }

  // Unit-test shortcut: return a deterministic vector without network/model IO.
  if (process.env.NODE_ENV === "test") {
    return generateTestVector(input, EMBEDDING_DIMENSION);
  }

  // ── Local provider path ──────────────────────────────────────────────────
  if (usesLocalModel) {
    try {
      return await runLocalEmbedding(input, type);
    } catch (error) {
      console.error(`[Embedding] Local model error (${EMBEDDING_MODEL}): ${error.message}`);
      throw new ApiError(500, `Embedding generation failed: ${error.message}`);
    }
  }

  // ── OpenAI provider path ─────────────────────────────────────────────────
  const client = getOpenAIEmbeddingClient();
  if (!client) {
    throw new ApiError(
      500,
      "Embedding provider is set to OpenAI but OPENAI_API_KEY is missing or invalid. " +
      "To use the local embedding model instead, set EMBEDDING_PROVIDER=local and " +
      "EMBEDDING_MODEL=Xenova/multilingual-e5-small in your .env file."
    );
  }

  try {
    const response = await callOpenAIWithRetry(client, input);
    const vector = response?.data?.[0]?.embedding;
    if (!Array.isArray(vector) || vector.length !== EMBEDDING_DIMENSION) {
      throw new Error(
        `Invalid embedding vector returned (length: ${vector?.length})`
      );
    }
    return vector;
  } catch (error) {
    console.error(
      `[Embedding] OpenAI API error (${EMBEDDING_MODEL}): ${error.message}`
    );
    throw new ApiError(500, `Embedding generation failed: ${error.message}`);
  }
};

/**
 * Generates embeddings for an array of text strings.
 *
 * Local provider: each text is embedded individually (supports arbitrary
 * batch sizes; concurrency is bounded by the model pipeline).
 * OpenAI provider: texts are batched in groups of up to 50 per API call.
 *
 * @param {string[]} texts
 * @param {object|string} [optionsOrType={}]
 * @param {"query"|"passage"} [requestedType="passage"]
 * @returns {Promise<number[][]>}
 */
export const generateBatchEmbeddings = async (
  texts,
  optionsOrType = {},
  requestedType = "passage"
) => {
  if (!Array.isArray(texts) || texts.length === 0) return [];

  const options = typeof optionsOrType === "string" ? {} : (optionsOrType || {});
  const type = typeof optionsOrType === "string" ? optionsOrType : requestedType;

  const sanitizedTexts = texts.map((text, index) => {
    const input = String(text || "").trim();
    if (!input) {
      throw new ApiError(
        400,
        `Chunk text at index ${index} is empty or invalid.`
      );
    }
    return input;
  });

  if (process.env.NODE_ENV === "test") {
    return sanitizedTexts.map((text) => generateTestVector(text, EMBEDDING_DIMENSION));
  }

  if (usesLocalModel) {
    // Sequential to avoid overloading the in-process WASM/ONNX runtime.
    return Promise.all(
      sanitizedTexts.map((text) => generateEmbedding(text, type))
    );
  }

  // OpenAI batch path
  const client = getOpenAIEmbeddingClient();
  if (!client) {
    throw new ApiError(
      500,
      "Embedding provider is set to OpenAI but OPENAI_API_KEY is missing or invalid. " +
      "To use the local embedding model instead, set EMBEDDING_PROVIDER=local and " +
      "EMBEDDING_MODEL=Xenova/multilingual-e5-small in your .env file."
    );
  }

  const batchSize = Math.max(1, Math.min(options.batchSize || 50, 100));
  const maxRetries = options.maxRetries || 3;
  const embeddings = [];

  for (let index = 0; index < sanitizedTexts.length; index += batchSize) {
    const batch = sanitizedTexts.slice(index, index + batchSize);
    try {
      const response = await callOpenAIWithRetry(client, batch, maxRetries);
      const sorted = (response?.data || [])
        .slice()
        .sort((left, right) => left.index - right.index);
      if (sorted.length !== batch.length) {
        throw new Error(
          `Batch count mismatch: submitted ${batch.length} items, received ${sorted.length} embeddings.`
        );
      }
      sorted.forEach((item, batchIndex) => {
        if (
          !Array.isArray(item.embedding) ||
          item.embedding.length !== EMBEDDING_DIMENSION
        ) {
          throw new Error(
            `Embedding dimension mismatch at batch item ${batchIndex}: ` +
            `expected ${EMBEDDING_DIMENSION}, got ${item.embedding?.length}`
          );
        }
        embeddings.push(item.embedding);
      });
    } catch (error) {
      console.error(
        `[Embedding] Batch ${Math.floor(index / batchSize) + 1} failed: ${error.message}`
      );
      throw new ApiError(
        500,
        `Batch embedding generation failed: ${error.message}`
      );
    }
  }

  return embeddings;
};

/**
 * Generates and persists embeddings for an array of DocumentChunk records.
 * Chunks that already have a valid EMBEDDING_DIMENSION-length embedding are skipped.
 *
 * @param {object[]} chunks  DocumentChunk Mongoose documents (must have ._id and .text).
 * @param {object}   [options]
 * @returns {Promise<{ totalChunks, embeddedCount, skippedCount }>}
 */
export const embedDocumentChunks = async (chunks, options = {}) => {
  if (!Array.isArray(chunks) || chunks.length === 0) {
    return { totalChunks: 0, embeddedCount: 0, skippedCount: 0 };
  }

  const chunksToEmbed = [];
  let skippedCount = 0;

  for (const chunk of chunks) {
    const hasValidVector =
      Array.isArray(chunk.embedding) &&
      chunk.embedding.length === EMBEDDING_DIMENSION &&
      chunk.embeddingStatus === "completed";
    if (hasValidVector) {
      skippedCount++;
    } else {
      chunksToEmbed.push(chunk);
    }
  }

  if (chunksToEmbed.length === 0) {
    return { totalChunks: chunks.length, embeddedCount: 0, skippedCount };
  }

  const texts = chunksToEmbed.map((chunk, index) => {
    const text = String(chunk.text || "").trim();
    if (!text) {
      throw new ApiError(
        400,
        `Chunk at index ${chunk.chunkIndex ?? index} has empty text; cannot generate embedding.`
      );
    }
    return text;
  });

  // Document chunks are passages, not queries.
  const embeddings = await generateBatchEmbeddings(texts, options, "passage");

  const bulkOps = chunksToEmbed.map((chunk, index) => ({
    updateOne: {
      filter: { _id: chunk._id },
      update: {
        $set: {
          embedding: embeddings[index],
          embeddingStatus: "completed",
          embeddedAt: new Date(),
        },
      },
    },
  }));

  await DocumentChunk.bulkWrite(bulkOps, { ordered: true });

  console.log(
    `[Embedding] Generated embeddings for ${chunksToEmbed.length} chunk(s); ` +
    `skipped ${skippedCount}.`
  );

  return {
    totalChunks: chunks.length,
    embeddedCount: chunksToEmbed.length,
    skippedCount,
  };
};
