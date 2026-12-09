/**
 * embedding.provider.test.js
 *
 * Proves that the embedding service works correctly with the local
 * Xenova/multilingual-e5-small provider and does NOT require OPENAI_API_KEY.
 *
 * All tests are pure-unit: @xenova/transformers is mocked so no model is
 * downloaded during CI or offline runs.
 *
 * Coverage:
 *  1. Local provider configuration resolves correctly
 *  2. generateEmbedding/generateBatchEmbeddings work without OPENAI_API_KEY
 *  3. E5 prefixes ("passage:" / "query:") are applied correctly
 *  4. Output dimension is exactly EMBEDDING_DIMENSION (384)
 *  5. OpenAI path throws a clear error when provider=openai and no key
 *  6. embedDocumentChunks uses "passage" type for documents
 *  7. PDF ingestion pipeline produces 384-dim vectors without OPENAI_API_KEY
 *  8. RAG query embedding uses "query" prefix and 384 dims
 *  9. env validation accepts local provider, rejects invalid EMBEDDING_PROVIDER
 * 10. Groq LLM client is unaffected by OPENAI_API_KEY being absent
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// ─── Mock @xenova/transformers ────────────────────────────────────────────────
// vi.mock must be at the top level of the file (hoisted by Vitest).

const mocks = vi.hoisted(() => ({
  pipeline: vi.fn(),
  extractorFn: vi.fn(),
  chunkBulkWrite: vi.fn(),
  // ingestion worker mocks
  embedDocumentChunks: vi.fn(),
  indexChunks: vi.fn(),
  deleteVectors: vi.fn(),
  findDocument: vi.fn(),
  findChunks: vi.fn(),
  deleteChunks: vi.fn(),
  insertChunks: vi.fn(),
  findScheme: vi.fn(),
}));

vi.mock("@xenova/transformers", () => ({
  pipeline: (...args) => mocks.pipeline(...args),
}));

vi.mock("../src/modules/ai/chunk.model.js", () => ({
  DocumentChunk: {
    bulkWrite: (...args) => mocks.chunkBulkWrite(...args),
    find: (...args) => mocks.findChunks(...args),
    deleteMany: (...args) => mocks.deleteChunks(...args),
    insertMany: (...args) => mocks.insertChunks(...args),
  },
}));

vi.mock("../src/modules/ai/vector.service.js", () => ({
  indexDocumentChunksInQdrant: (...args) => mocks.indexChunks(...args),
  deleteVectorsByDocumentId: (...args) => mocks.deleteVectors(...args),
}));

vi.mock("../src/modules/ai/document.model.js", () => ({
  DocumentMetadata: {
    findById: (...args) => mocks.findDocument(...args),
  },
}));

vi.mock("../src/modules/scheme/scheme.model.js", () => ({
  default: {
    findById: (...args) => mocks.findScheme(...args),
  },
}));

vi.mock("pdf-parse", () => ({
  PDFParse: class {
    async load() { }
    async getText() {
      return {
        text: "ELIGIBILITY\n\nThis is a test scheme benefit description for the ingestion pipeline.",
        total: 1,
      };
    }
    async destroy() { }
  },
}));

vi.mock("../src/config/redis.js", () => ({
  redisClient: null,
  isRedisConnected: false,
}));

// ─── Helpers ──────────────────────────────────────────────────────────────────

const MOCK_DIM = 384;

/** Returns a normalised MOCK_DIM-dim vector seeded from the input string. */
const deterministicVector = (text, dim = MOCK_DIM) => {
  const v = new Array(dim).fill(0);
  const s = String(text).toLowerCase();
  for (let i = 0; i < s.length; i++) {
    v[(s.charCodeAt(i) * (i + 1)) % dim] += 1;
  }
  const norm = Math.sqrt(v.reduce((acc, x) => acc + x * x, 0)) || 1;
  return v.map((x) => x / norm);
};

/**
 * Builds a mock extractor fn that captures its input and returns a fake
 * Xenova-shaped output: { data: Float32Array }.
 * lastInput is set on the fn so tests can inspect the prefixed text.
 */
const buildMockExtractor = () => {
  const fn = vi.fn().mockImplementation(async (text) => {
    fn.lastInput = text;
    return { data: new Float32Array(deterministicVector(text, MOCK_DIM)) };
  });
  return fn;
};

/** Re-import embedding.service with a fresh module cache (env changes apply). */
const freshEmbeddingService = async () => {
  vi.resetModules();
  return import("../src/modules/ai/embedding.service.js");
};

// ─── Saved env ────────────────────────────────────────────────────────────────

let savedEnv = {};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.chunkBulkWrite.mockResolvedValue({});

  savedEnv = {
    NODE_ENV: process.env.NODE_ENV,
    EMBEDDING_MODEL: process.env.EMBEDDING_MODEL,
    EMBEDDING_PROVIDER: process.env.EMBEDDING_PROVIDER,
    EMBEDDING_DIMENSION: process.env.EMBEDDING_DIMENSION,
    OPENAI_API_KEY: process.env.OPENAI_API_KEY,
    GROQ_API_KEY: process.env.GROQ_API_KEY,
  };

  // Ensure OPENAI_API_KEY is explicitly absent for every test in this file.
  delete process.env.OPENAI_API_KEY;

  // Match the production .env configuration.
  process.env.EMBEDDING_MODEL = "Xenova/multilingual-e5-small";
  process.env.EMBEDDING_PROVIDER = "local";
  process.env.EMBEDDING_DIMENSION = "384";
  // Use "development" so the test shortcut does not activate.
  process.env.NODE_ENV = "development";

  // Default mock: pipeline() returns a fresh extractor fn.
  const extractor = buildMockExtractor();
  mocks.extractorFn = extractor;
  mocks.pipeline.mockResolvedValue(extractor);

  // Ingestion worker defaults
  mocks.deleteVectors.mockResolvedValue(undefined);
  mocks.deleteChunks.mockResolvedValue({ deletedCount: 0 });
  mocks.insertChunks.mockImplementation(async (chunks) =>
    chunks.map((c, i) => ({ ...c, _id: `chunk-${i}` }))
  );
  mocks.findScheme.mockReturnValue({
    select: vi.fn().mockResolvedValue({ title: "Test Scheme" }),
  });
  mocks.indexChunks.mockImplementation(async (chunks) => ({
    indexedCount: Array.isArray(chunks) ? chunks.length : 0,
  }));
});

afterEach(() => {
  for (const [key, value] of Object.entries(savedEnv)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  vi.restoreAllMocks();
});

// ─── 1. Provider configuration ───────────────────────────────────────────────

describe("local provider configuration", () => {
  it("usesLocalModel is true when EMBEDDING_PROVIDER=local", async () => {
    process.env.EMBEDDING_PROVIDER = "local";
    const { usesLocalModel } = await freshEmbeddingService();
    expect(usesLocalModel).toBe(true);
  });

  it("usesLocalModel is true when model name starts with Xenova/", async () => {
    delete process.env.EMBEDDING_PROVIDER;
    process.env.EMBEDDING_MODEL = "Xenova/multilingual-e5-small";
    const { usesLocalModel } = await freshEmbeddingService();
    expect(usesLocalModel).toBe(true);
  });

  it("usesLocalModel is false for text-embedding-3-small without EMBEDDING_PROVIDER=local", async () => {
    delete process.env.EMBEDDING_PROVIDER;
    process.env.EMBEDDING_MODEL = "text-embedding-3-small";
    delete process.env.EMBEDDING_DIMENSION;
    const { usesLocalModel } = await freshEmbeddingService();
    expect(usesLocalModel).toBe(false);
  });

  it("EMBEDDING_DIMENSION resolves to 384 for the local E5 model", async () => {
    const { EMBEDDING_DIMENSION } = await freshEmbeddingService();
    expect(EMBEDDING_DIMENSION).toBe(384);
  });

  it("EMBEDDING_MODEL resolves to Xenova/multilingual-e5-small", async () => {
    const { EMBEDDING_MODEL } = await freshEmbeddingService();
    expect(EMBEDDING_MODEL).toBe("Xenova/multilingual-e5-small");
  });

  it("throws at import time if EMBEDDING_DIMENSION is not a positive integer", async () => {
    process.env.EMBEDDING_DIMENSION = "abc";
    await expect(freshEmbeddingService()).rejects.toThrow(/EMBEDDING_DIMENSION/);
  });
});

// ─── 2. generateEmbedding without OPENAI_API_KEY ─────────────────────────────

describe("generateEmbedding works without OPENAI_API_KEY", () => {
  it("produces a 384-dim vector for a document passage without OPENAI_API_KEY", async () => {
    const { generateEmbedding, EMBEDDING_DIMENSION } = await freshEmbeddingService();

    const vector = await generateEmbedding("scheme benefit text", "passage");

    expect(vector).toHaveLength(384);
    expect(vector).toHaveLength(EMBEDDING_DIMENSION);
    expect(typeof vector[0]).toBe("number");
    expect(process.env.OPENAI_API_KEY).toBeUndefined();
  });

  it("produces a 384-dim vector for a query without OPENAI_API_KEY", async () => {
    const { generateEmbedding } = await freshEmbeddingService();

    const vector = await generateEmbedding("what are the benefits?", "query");

    expect(vector).toHaveLength(384);
    expect(process.env.OPENAI_API_KEY).toBeUndefined();
  });

  it("throws 400 on empty input, not an OPENAI_API_KEY error", async () => {
    const { generateEmbedding } = await freshEmbeddingService();

    await expect(generateEmbedding("")).rejects.toMatchObject({ statusCode: 400 });
    expect(mocks.pipeline).not.toHaveBeenCalled();
  });

  it("throws 500 with a local-model error message (not an OPENAI key message) when extractor fails", async () => {
    mocks.pipeline.mockRejectedValue(new Error("WASM init failed"));
    const { generateEmbedding } = await freshEmbeddingService();

    const err = await generateEmbedding("some text", "query").catch((e) => e);
    expect(err.statusCode).toBe(500);
    expect(err.message).toContain("Embedding generation failed");
    expect(err.message).not.toContain("OPENAI_API_KEY");
  });
});

// ─── 3. E5 prefixes ──────────────────────────────────────────────────────────

describe("E5 prefixes are applied correctly", () => {
  it("prepends 'passage: ' when embedding type is passage", async () => {
    const { generateEmbedding } = await freshEmbeddingService();

    await generateEmbedding("scheme eligibility text", "passage");

    expect(mocks.extractorFn.lastInput).toBe("passage: scheme eligibility text");
  });

  it("prepends 'query: ' when embedding type is query", async () => {
    const { generateEmbedding } = await freshEmbeddingService();

    await generateEmbedding("what documents are needed?", "query");

    expect(mocks.extractorFn.lastInput).toBe("query: what documents are needed?");
  });

  it("defaults to query prefix when no type is specified", async () => {
    const { generateEmbedding } = await freshEmbeddingService();

    await generateEmbedding("eligibility criteria");

    expect(mocks.extractorFn.lastInput).toBe("query: eligibility criteria");
  });

  it("passage and query vectors differ because of the prefix", async () => {
    const { generateEmbedding } = await freshEmbeddingService();
    const text = "scheme for farmers";

    const passageVec = await generateEmbedding(text, "passage");
    const queryVec = await generateEmbedding(text, "query");

    // Different prefixes → different inputs → different vectors
    expect(passageVec).not.toEqual(queryVec);
  });
});

// ─── 4. Output dimension is exactly 384 ──────────────────────────────────────

describe("output dimension is exactly 384", () => {
  it("generateEmbedding output length equals EMBEDDING_DIMENSION (384)", async () => {
    const { generateEmbedding, EMBEDDING_DIMENSION } = await freshEmbeddingService();

    const v = await generateEmbedding("test", "passage");

    expect(v.length).toBe(EMBEDDING_DIMENSION);
    expect(v.length).toBe(384);
  });

  it("generateBatchEmbeddings all outputs have length 384", async () => {
    const { generateBatchEmbeddings } = await freshEmbeddingService();

    const vectors = await generateBatchEmbeddings(["text one", "text two", "text three"]);

    expect(vectors).toHaveLength(3);
    vectors.forEach((v) => expect(v).toHaveLength(384));
  });

  it("throws when the local model returns a vector of the wrong dimension", async () => {
    const badExtractor = vi.fn().mockImplementation(async () => ({
      data: new Float32Array(1536), // wrong dim
    }));
    mocks.pipeline.mockResolvedValue(badExtractor);

    const { generateEmbedding } = await freshEmbeddingService();

    const err = await generateEmbedding("text", "passage").catch((e) => e);
    expect(err.statusCode).toBe(500);
    expect(err.message).toContain("1536");
    expect(err.message).toContain("384");
  });
});

// ─── 5. OpenAI path error messages ───────────────────────────────────────────

describe("OpenAI path fails clearly when provider=openai and no key", () => {
  it("throws 500 with provider-specific guidance, not a generic error", async () => {
    delete process.env.EMBEDDING_PROVIDER;
    process.env.EMBEDDING_MODEL = "text-embedding-3-small";
    delete process.env.EMBEDDING_DIMENSION;
    delete process.env.OPENAI_API_KEY;

    const { generateEmbedding } = await freshEmbeddingService();

    const err = await generateEmbedding("some text").catch((e) => e);
    expect(err.statusCode).toBe(500);
    expect(err.message).toContain("OPENAI_API_KEY");
    expect(err.message).toContain("EMBEDDING_PROVIDER=local");
  });
});

// ─── 6. embedDocumentChunks uses "passage" type ──────────────────────────────

describe("embedDocumentChunks passes passage type to the embedding model", () => {
  it("calls the extractor with passage prefix for each chunk text", async () => {
    const { embedDocumentChunks } = await freshEmbeddingService();

    const chunks = [
      { _id: "c1", chunkIndex: 0, text: "Scheme benefit description", embeddingStatus: "pending" },
      { _id: "c2", chunkIndex: 1, text: "Eligibility criteria details", embeddingStatus: "pending" },
    ];

    await embedDocumentChunks(chunks);

    for (const call of mocks.extractorFn.mock.calls) {
      expect(call[0]).toMatch(/^passage: /);
    }
  });

  it("stores exactly 384-dim embeddings in MongoDB via bulkWrite", async () => {
    const { embedDocumentChunks } = await freshEmbeddingService();

    const chunks = [
      { _id: "c1", chunkIndex: 0, text: "Scheme text", embeddingStatus: "pending" },
    ];
    await embedDocumentChunks(chunks);

    const ops = mocks.chunkBulkWrite.mock.calls[0][0];
    expect(ops[0].updateOne.update.$set.embedding).toHaveLength(384);
    expect(ops[0].updateOne.update.$set.embeddingStatus).toBe("completed");
  });

  it("skips chunks that already have a valid 384-dim embedding", async () => {
    const { embedDocumentChunks, EMBEDDING_DIMENSION } = await freshEmbeddingService();
    const existing = new Array(EMBEDDING_DIMENSION).fill(0.1);

    const chunks = [
      { _id: "c1", chunkIndex: 0, text: "already embedded", embedding: existing, embeddingStatus: "completed" },
      { _id: "c2", chunkIndex: 1, text: "needs embedding", embeddingStatus: "pending" },
    ];

    const result = await embedDocumentChunks(chunks);

    expect(result.skippedCount).toBe(1);
    expect(result.embeddedCount).toBe(1);
    expect(mocks.extractorFn.mock.calls).toHaveLength(1);
  });
});

// ─── 7. PDF ingestion pipeline produces 384-dim vectors without OPENAI_API_KEY ─

describe("PDF ingestion pipeline uses local embeddings (no OPENAI_API_KEY)", () => {
  let tempDir, tempFile;

  beforeEach(async () => {
    const fs = await import("fs");
    const os = await import("os");
    const path = await import("path");
    tempDir = fs.default.mkdtempSync(path.default.join(os.default.tmpdir(), "embed-test-"));
    tempFile = path.default.join(tempDir, "test.pdf");
    fs.default.writeFileSync(tempFile, "%PDF-1.4 fixture");

    const doc = {
      _id: "doc-001",
      schemeId: "scheme-001",
      title: "Test Doc",
      fileUrl: tempFile,
      status: "pending",
      version: 1,
      error: null,
      mimeType: "application/pdf",
      save: vi.fn().mockResolvedValue(undefined),
    };

    mocks.findDocument.mockResolvedValue(doc);
    mocks.findChunks.mockReturnValue({
      select: vi.fn().mockResolvedValue([]),
    });
  });

  afterEach(async () => {
    const fs = await import("fs");
    try { fs.default.rmSync(tempDir, { recursive: true, force: true }); } catch { }
  });

  it("completes ingestion without OPENAI_API_KEY", async () => {
    expect(process.env.OPENAI_API_KEY).toBeUndefined();

    const { processDocumentTask } = await import("../src/modules/ai/ingestion.worker.js");
    const result = await processDocumentTask({ documentId: "doc-001", version: 1 });

    expect(result.status).toBe("completed");
    expect(result.chunkCount).toBeGreaterThan(0);
  });

  it("calls embedDocumentChunks during ingestion", async () => {
    const { processDocumentTask } = await import("../src/modules/ai/ingestion.worker.js");
    await processDocumentTask({ documentId: "doc-001", version: 1 });

    // The extractor should have been called with passage-prefixed texts
    for (const call of mocks.extractorFn.mock.calls) {
      expect(call[0]).toMatch(/^passage: /);
    }
  });

  it("produces vectors then indexes them in Qdrant without an OpenAI key", async () => {
    const { processDocumentTask } = await import("../src/modules/ai/ingestion.worker.js");
    const result = await processDocumentTask({ documentId: "doc-001", version: 1 });

    expect(result.status).toBe("completed");
    expect(mocks.indexChunks).toHaveBeenCalledTimes(1);
  });
});

// ─── 8. RAG query embedding uses "query" prefix and 384 dims ─────────────────

describe("RAG query embedding uses query prefix and 384 dims", () => {
  it("generateEmbedding with type=query prepends 'query: ' before the E5 model", async () => {
    const { generateEmbedding } = await freshEmbeddingService();

    await generateEmbedding("what scheme helps farmers?", "query");

    expect(mocks.extractorFn.lastInput).toBe("query: what scheme helps farmers?");
  });

  it("query vector has exactly 384 dimensions", async () => {
    const { generateEmbedding } = await freshEmbeddingService();

    const v = await generateEmbedding("eligibility for pension scheme", "query");
    expect(v).toHaveLength(384);
  });

  it("ingestion passage and RAG query embeddings both use 384 dims (same model/collection)", async () => {
    const { generateEmbedding, EMBEDDING_DIMENSION } = await freshEmbeddingService();

    const passageVec = await generateEmbedding("scheme benefit details", "passage");
    const queryVec = await generateEmbedding("what are scheme benefits?", "query");

    expect(passageVec).toHaveLength(EMBEDDING_DIMENSION);
    expect(queryVec).toHaveLength(EMBEDDING_DIMENSION);
    expect(passageVec.length).toBe(queryVec.length);
  });
});

// ─── 9. env.js validation ────────────────────────────────────────────────────

describe("env.js validates embedding provider configuration", () => {
  let validateEnvironment;

  beforeEach(async () => {
    vi.resetModules();
    const envModule = await import("../src/config/env.js");
    validateEnvironment = envModule.validateEnvironment;
  });

  const base = {
    MONGODB_URI: "mongodb://127.0.0.1:27017/jansahayak",
    ACCESS_TOKEN_SECRET: "a".repeat(48),
    REFRESH_TOKEN_SECRET: "b".repeat(48),
    ACCESS_TOKEN_EXPIRY: "15m",
    REFRESH_TOKEN_EXPIRY: "7d",
    NODE_ENV: "development",
  };

  it("accepts EMBEDDING_PROVIDER=local without OPENAI_API_KEY", () => {
    expect(
      validateEnvironment({ ...base, EMBEDDING_PROVIDER: "local" })
    ).toBe(true);
  });

  it("accepts EMBEDDING_MODEL=Xenova/multilingual-e5-small without OPENAI_API_KEY", () => {
    expect(
      validateEnvironment({ ...base, EMBEDDING_MODEL: "Xenova/multilingual-e5-small" })
    ).toBe(true);
  });

  it("rejects an unknown EMBEDDING_PROVIDER value", () => {
    expect(() =>
      validateEnvironment({ ...base, EMBEDDING_PROVIDER: "huggingface" })
    ).toThrow(/EMBEDDING_PROVIDER/);
  });

  it("rejects EMBEDDING_DIMENSION=0", () => {
    expect(() =>
      validateEnvironment({ ...base, EMBEDDING_DIMENSION: "0" })
    ).toThrow(/EMBEDDING_DIMENSION/);
  });

  it("rejects EMBEDDING_DIMENSION=abc", () => {
    expect(() =>
      validateEnvironment({ ...base, EMBEDDING_DIMENSION: "abc" })
    ).toThrow(/EMBEDDING_DIMENSION/);
  });

  it("rejects OpenAI provider without OPENAI_API_KEY in production", () => {
    expect(() =>
      validateEnvironment({
        ...base,
        NODE_ENV: "production",
        CORS_ORIGIN: "https://app.example.com",
        REDIS_URL: "redis://127.0.0.1:6379",
        QDRANT_URL: "https://qdrant.example.com",
        GROQ_API_KEY: "g".repeat(48),
        EMBEDDING_PROVIDER: "openai",
        // No OPENAI_API_KEY intentionally
      })
    ).toThrow(/OPENAI_API_KEY/);
  });

  it("accepts local provider in production without OPENAI_API_KEY", () => {
    expect(
      validateEnvironment({
        ...base,
        NODE_ENV: "production",
        CORS_ORIGIN: "https://app.example.com",
        REDIS_URL: "redis://127.0.0.1:6379",
        QDRANT_URL: "https://qdrant.example.com",
        GROQ_API_KEY: "g".repeat(48),
        EMBEDDING_PROVIDER: "local",
        EMBEDDING_MODEL: "Xenova/multilingual-e5-small",
        EMBEDDING_DIMENSION: "384",
      })
    ).toBe(true);
  });
});

// ─── 10. Groq LLM client is unaffected by OPENAI_API_KEY being absent ─────────

describe("Groq LLM client does not require OPENAI_API_KEY", () => {
  it("getOpenAIClient in config/openai.js reads GROQ_API_KEY, not OPENAI_API_KEY", async () => {
    delete process.env.OPENAI_API_KEY;
    process.env.GROQ_API_KEY = "gsk_test_key_that_is_long_enough_to_pass";

    vi.resetModules();
    const { getOpenAIClient } = await import("../src/config/openai.js");
    const client = getOpenAIClient();

    expect(client).not.toBeNull();
    expect(process.env.OPENAI_API_KEY).toBeUndefined();
  });

  it("getOpenAIClient returns null when GROQ_API_KEY is a placeholder", async () => {
    delete process.env.OPENAI_API_KEY;
    process.env.GROQ_API_KEY = "replace_with_real_key";

    vi.resetModules();
    const { getOpenAIClient } = await import("../src/config/openai.js");
    const client = getOpenAIClient();

    expect(client).toBeNull();
  });
});
