/**
 * vector.dimension.test.js
 *
 * Tests for Qdrant collection dimension-mismatch handling, versioned-collection
 * migration, cleanup safety, ingestion retry, and consistent dimension use
 * across ingestion and retrieval.
 *
 * All tests are pure-unit: Qdrant, MongoDB and embedding calls are mocked.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

// ─── Shared Qdrant mock ───────────────────────────────────────────────────────
const mocks = vi.hoisted(() => ({
  getCollections: vi.fn(),
  getCollection: vi.fn(),
  createCollection: vi.fn(),
  createPayloadIndex: vi.fn(),
  upsert: vi.fn(),
  delete: vi.fn(),
  query: vi.fn(),
  // MongoDB mocks
  chunkUpdateMany: vi.fn(),
  // Embedding mock
  generateEmbedding: vi.fn(),
  generateBatchEmbeddings: vi.fn(),
}));

vi.mock("../src/config/qdrant.js", () => ({
  qdrantClient: {
    getCollections:     (...a) => mocks.getCollections(...a),
    getCollection:      (...a) => mocks.getCollection(...a),
    createCollection:   (...a) => mocks.createCollection(...a),
    createPayloadIndex: (...a) => mocks.createPayloadIndex(...a),
    upsert:             (...a) => mocks.upsert(...a),
    delete:             (...a) => mocks.delete(...a),
    query:              (...a) => mocks.query(...a),
  },
  QDRANT_COLLECTION_NAME: "scheme_knowledge",
}));

vi.mock("../src/modules/ai/chunk.model.js", () => ({
  DocumentChunk: { updateMany: (...a) => mocks.chunkUpdateMany(...a) },
}));

vi.mock("../src/modules/ai/embedding.service.js", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    generateEmbedding: (...a) => mocks.generateEmbedding(...a),
    generateBatchEmbeddings: (...a) => mocks.generateBatchEmbeddings(...a),
  };
});

import { EMBEDDING_DIMENSION } from "../src/modules/ai/embedding.service.js";
import {
  ensureCollection,
  resolveActiveCollection,
  _resetCollectionCache,
  upsertPoints,
  indexDocumentChunksInQdrant,
  deleteVectorsByDocumentId,
  deleteVectorsBySchemeId,
  searchVectors,
} from "../src/modules/ai/vector.service.js";

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Returns a mock collection-info object with a given vector size. */
const collectionInfo = (size) => ({
  config: { params: { vectors: { size, distance: "Cosine" } } },
});

/** Returns a valid test embedding vector of the correct dimension. */
const testVector = (dim = EMBEDDING_DIMENSION) => new Array(dim).fill(0.1);

/** Returns a minimal DocumentChunk-like object with a valid embedding. */
const makeChunk = (id, dim = EMBEDDING_DIMENSION) => ({
  _id: `chunk-${id}`,
  chunkIndex: id,
  section: "Benefits",
  text: `Chunk text ${id}`,
  charCount: 10,
  embedding: testVector(dim),
  schemeId: "scheme-001",
  schemeTitle: "Test Scheme",
});

/** Returns a minimal DocumentMetadata-like object. */
const makeDoc = (id = "doc-001") => ({
  _id: id,
  title: "Test Doc",
  schemeId: "scheme-001",
  version: 1,
});

// ─── Default beforeEach ───────────────────────────────────────────────────────

beforeEach(() => {
  vi.clearAllMocks();
  _resetCollectionCache();

  // Happy-path defaults: collection exists with matching dimension.
  mocks.getCollections.mockResolvedValue({
    collections: [{ name: "scheme_knowledge" }],
  });
  mocks.getCollection.mockResolvedValue(collectionInfo(EMBEDDING_DIMENSION));
  mocks.createCollection.mockResolvedValue(undefined);
  mocks.createPayloadIndex.mockResolvedValue(undefined);
  mocks.upsert.mockResolvedValue(undefined);
  mocks.delete.mockResolvedValue(undefined);
  mocks.query.mockResolvedValue({ points: [] });
  mocks.chunkUpdateMany.mockResolvedValue({ modifiedCount: 1 });
  mocks.generateEmbedding.mockResolvedValue(testVector());
});

// ─── 1. Dimension matching ────────────────────────────────────────────────────

describe("dimension matching", () => {
  it("resolves to the base collection when dimensions match", async () => {
    const name = await resolveActiveCollection();
    expect(name).toBe("scheme_knowledge");
    expect(mocks.createCollection).not.toHaveBeenCalled();
  });

  it("creates the base collection when it does not exist and returns its name", async () => {
    mocks.getCollections.mockResolvedValue({ collections: [] });

    const name = await resolveActiveCollection();

    expect(name).toBe("scheme_knowledge");
    expect(mocks.createCollection).toHaveBeenCalledWith("scheme_knowledge", {
      vectors: { size: EMBEDDING_DIMENSION, distance: "Cosine" },
    });
  });

  it("confirms the configured EMBEDDING_DIMENSION equals the existing collection size", async () => {
    // This test validates that the .env / embedding service and the live
    // collection are consistent.  With a matching mock it must resolve cleanly.
    const name = await ensureCollection();
    expect(name).toBe("scheme_knowledge");
    // No creation needed
    expect(mocks.createCollection).not.toHaveBeenCalled();
  });
});

// ─── 2. Dimension mismatch / migration ──────────────────────────────────────

describe("dimension mismatch — versioned collection migration", () => {
  it("creates a versioned collection instead of throwing when base dim differs", async () => {
    const badDim = EMBEDDING_DIMENSION + 512;
    mocks.getCollection.mockResolvedValue(collectionInfo(badDim));
    // Versioned collection does not exist yet
    mocks.getCollections.mockResolvedValue({
      collections: [{ name: "scheme_knowledge" }],
    });

    const name = await resolveActiveCollection();

    expect(name).toBe(`scheme_knowledge_v${EMBEDDING_DIMENSION}`);
    expect(mocks.createCollection).toHaveBeenCalledWith(
      `scheme_knowledge_v${EMBEDDING_DIMENSION}`,
      { vectors: { size: EMBEDDING_DIMENSION, distance: "Cosine" } }
    );
  });

  it("never deletes or overwrites the base collection during migration", async () => {
    const badDim = EMBEDDING_DIMENSION + 512;
    mocks.getCollection.mockResolvedValue(collectionInfo(badDim));
    mocks.getCollections.mockResolvedValue({
      collections: [{ name: "scheme_knowledge" }],
    });

    await resolveActiveCollection();

    expect(mocks.delete).not.toHaveBeenCalled();
    // createCollection must only be called for the versioned name
    for (const call of mocks.createCollection.mock.calls) {
      expect(call[0]).not.toBe("scheme_knowledge");
    }
  });

  it("reuses an existing versioned collection without recreating it", async () => {
    const badDim = EMBEDDING_DIMENSION + 512;
    const vName = `scheme_knowledge_v${EMBEDDING_DIMENSION}`;
    mocks.getCollections.mockResolvedValue({
      collections: [{ name: "scheme_knowledge" }, { name: vName }],
    });
    mocks.getCollection
      .mockResolvedValueOnce(collectionInfo(badDim))   // base
      .mockResolvedValueOnce(collectionInfo(EMBEDDING_DIMENSION)); // versioned

    const name = await resolveActiveCollection();

    expect(name).toBe(vName);
    expect(mocks.createCollection).not.toHaveBeenCalled();
  });

  it("throws 503 when the versioned collection itself has a conflicting dimension", async () => {
    const badDim = EMBEDDING_DIMENSION + 512;
    const vName = `scheme_knowledge_v${EMBEDDING_DIMENSION}`;
    mocks.getCollections.mockResolvedValue({
      collections: [{ name: "scheme_knowledge" }, { name: vName }],
    });
    mocks.getCollection
      .mockResolvedValueOnce(collectionInfo(badDim))       // base — wrong
      .mockResolvedValueOnce(collectionInfo(badDim + 100)); // versioned — also wrong

    await expect(resolveActiveCollection()).rejects.toMatchObject({ statusCode: 503 });
  });

  it("all subsequent operations use the versioned collection after migration", async () => {
    const badDim = EMBEDDING_DIMENSION + 512;
    mocks.getCollection.mockResolvedValue(collectionInfo(badDim));
    mocks.getCollections.mockResolvedValue({
      collections: [{ name: "scheme_knowledge" }],
    });

    // After resolveActiveCollection, the cache points to the versioned name.
    const activeName = await resolveActiveCollection();
    expect(activeName).toBe(`scheme_knowledge_v${EMBEDDING_DIMENSION}`);

    // upsert should write to the versioned collection
    await upsertPoints([{ id: "id-1", vector: testVector(), payload: {} }]);
    expect(mocks.upsert.mock.calls[0][0]).toBe(`scheme_knowledge_v${EMBEDDING_DIMENSION}`);

    // search should query the versioned collection
    await searchVectors(testVector(), 3);
    expect(mocks.query.mock.calls[0][0]).toBe(`scheme_knowledge_v${EMBEDDING_DIMENSION}`);
  });
});

// ─── 3. Cleanup safety with dimension mismatch ───────────────────────────────

describe("cleanup safety when collection has wrong dimension", () => {
  it("deleteVectorsByDocumentId resolves without throwing when Qdrant returns 404", async () => {
    mocks.delete.mockRejectedValue(
      Object.assign(new Error("Collection doesn't exist"), { status: 404 })
    );
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    await expect(deleteVectorsByDocumentId("doc-001")).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalled();
  });

  it("deleteVectorsBySchemeId resolves without throwing when Qdrant returns 404", async () => {
    mocks.delete.mockRejectedValue(
      Object.assign(new Error("Not found"), { status: 404 })
    );
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    await expect(deleteVectorsBySchemeId("scheme-001")).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalled();
  });

  it("deleteVectorsByDocumentId propagates non-404 errors as 503", async () => {
    mocks.delete.mockRejectedValue(new Error("connection reset"));
    vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(deleteVectorsByDocumentId("doc-001"))
      .rejects.toMatchObject({ statusCode: 503 });
  });

  it("deleteVectorsBySchemeId propagates non-404 errors as 503", async () => {
    mocks.delete.mockRejectedValue(new Error("internal server error"));
    vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(deleteVectorsBySchemeId("scheme-001"))
      .rejects.toMatchObject({ statusCode: 503 });
  });

  it("deleteVectorsByDocumentId with null documentId returns without calling Qdrant", async () => {
    await deleteVectorsByDocumentId(null);
    expect(mocks.delete).not.toHaveBeenCalled();
  });

  it("deleteVectorsBySchemeId with null schemeId returns without calling Qdrant", async () => {
    await deleteVectorsBySchemeId(null);
    expect(mocks.delete).not.toHaveBeenCalled();
  });
});

// ─── 4. Ingestion retry safety ───────────────────────────────────────────────

describe("ingestion retry safety", () => {
  it("upserts are idempotent — same point IDs on a second call produce no duplicates", async () => {
    const chunks = [makeChunk(0), makeChunk(1)];
    const doc = makeDoc();

    await indexDocumentChunksInQdrant(chunks, doc);
    await indexDocumentChunksInQdrant(chunks, doc);

    // Both upsert calls must use the same point IDs (deterministic)
    const ids1 = mocks.upsert.mock.calls[0][1].points.map((p) => p.id);
    const ids2 = mocks.upsert.mock.calls[1][1].points.map((p) => p.id);
    expect(ids1).toEqual(ids2);
  });

  it("throws when a chunk has an embedding of the wrong dimension", async () => {
    const badDimChunk = makeChunk(0, EMBEDDING_DIMENSION + 100);
    const doc = makeDoc();

    await expect(indexDocumentChunksInQdrant([badDimChunk], doc))
      .rejects.toMatchObject({ statusCode: 500 });
    expect(mocks.upsert).not.toHaveBeenCalled();
  });

  it("does not mark chunks as vectorized in MongoDB when Qdrant upsert fails", async () => {
    mocks.upsert.mockRejectedValue(new Error("Qdrant write error"));
    vi.spyOn(console, "error").mockImplementation(() => {});

    const chunks = [makeChunk(0)];
    await expect(indexDocumentChunksInQdrant(chunks, makeDoc()))
      .rejects.toMatchObject({ statusCode: 503 });

    expect(mocks.chunkUpdateMany).not.toHaveBeenCalled();
  });

  it("marks chunks vectorized in MongoDB only after successful Qdrant upsert", async () => {
    const chunks = [makeChunk(0), makeChunk(1)];
    await indexDocumentChunksInQdrant(chunks, makeDoc());

    expect(mocks.chunkUpdateMany).toHaveBeenCalledWith(
      { _id: { $in: ["chunk-0", "chunk-1"] } },
      { $set: { vectorized: true, vectorizedAt: expect.any(Date) } }
    );
  });

  it("returns indexedCount equal to the number of chunks provided", async () => {
    const chunks = [makeChunk(0), makeChunk(1), makeChunk(2)];
    const result = await indexDocumentChunksInQdrant(chunks, makeDoc());

    expect(result.indexedCount).toBe(3);
  });

  it("returns indexedCount 0 for an empty chunk array without touching Qdrant", async () => {
    const result = await indexDocumentChunksInQdrant([], makeDoc());

    expect(result.indexedCount).toBe(0);
    expect(mocks.upsert).not.toHaveBeenCalled();
  });
});

// ─── 5. Consistent model/dimension across ingestion and retrieval ─────────────

describe("consistent embedding model and dimension across ingestion and retrieval", () => {
  it("EMBEDDING_DIMENSION is a positive integer", () => {
    expect(Number.isInteger(EMBEDDING_DIMENSION)).toBe(true);
    expect(EMBEDDING_DIMENSION).toBeGreaterThan(0);
  });

  it("ingestion vector length matches EMBEDDING_DIMENSION", async () => {
    const chunks = [makeChunk(0)];
    await indexDocumentChunksInQdrant(chunks, makeDoc());

    const pointVector = mocks.upsert.mock.calls[0][1].points[0].vector;
    expect(pointVector).toHaveLength(EMBEDDING_DIMENSION);
  });

  it("ensureCollection uses EMBEDDING_DIMENSION as the vector size", async () => {
    mocks.getCollections.mockResolvedValue({ collections: [] });

    await ensureCollection();

    expect(mocks.createCollection).toHaveBeenCalledWith(
      "scheme_knowledge",
      expect.objectContaining({
        vectors: expect.objectContaining({ size: EMBEDDING_DIMENSION }),
      })
    );
  });

  it("searchVectors passes the query vector directly (dimension is callers responsibility)", async () => {
    const qVec = testVector();
    await searchVectors(qVec, 5);

    expect(mocks.query).toHaveBeenCalledWith(
      "scheme_knowledge",
      expect.objectContaining({ query: qVec })
    );
  });
});

// ─── 6. Payload index idempotency ────────────────────────────────────────────

describe("payload index creation is idempotent", () => {
  it("does not throw when indexes already exist (status 400)", async () => {
    mocks.createPayloadIndex.mockRejectedValue(
      Object.assign(new Error("Index already exists"), { status: 400 })
    );

    await expect(ensureCollection()).resolves.toBeDefined();
  });

  it("does not throw when indexes already exist (message contains 'already exists')", async () => {
    mocks.createPayloadIndex.mockRejectedValue(
      new Error("Field schema already exists for this field")
    );

    await expect(ensureCollection()).resolves.toBeDefined();
  });

  it("does rethrow unexpected index-creation errors", async () => {
    mocks.createPayloadIndex.mockRejectedValue(
      Object.assign(new Error("Auth failed"), { status: 403 })
    );

    await expect(ensureCollection()).rejects.toMatchObject({ statusCode: 503 });
  });
});

// ─── 7. Named-vector format support ──────────────────────────────────────────

describe("named-vector format in collection config", () => {
  it("resolves the vector size from named-vector format", async () => {
    // Some Qdrant deployments return { vectors: { default: { size: N } } }
    mocks.getCollection.mockResolvedValue({
      config: {
        params: {
          vectors: {
            default: { size: EMBEDDING_DIMENSION, distance: "Cosine" },
          },
        },
      },
    });

    const name = await resolveActiveCollection();
    expect(name).toBe("scheme_knowledge");
    expect(mocks.createCollection).not.toHaveBeenCalled();
  });
});
