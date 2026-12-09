import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getCollections: vi.fn(),
  getCollection: vi.fn(),
  createCollection: vi.fn(),
  createPayloadIndex: vi.fn(),
  upsert: vi.fn(),
  delete: vi.fn(),
  query: vi.fn(),
}));

vi.mock("../src/config/qdrant.js", () => ({
  qdrantClient: {
    getCollections: mocks.getCollections,
    getCollection: mocks.getCollection,
    createCollection: mocks.createCollection,
    createPayloadIndex: mocks.createPayloadIndex,
    upsert: mocks.upsert,
    delete: mocks.delete,
    query: mocks.query,
  },
  QDRANT_COLLECTION_NAME: "test-schemes",
}));

import { EMBEDDING_DIMENSION } from "../src/modules/ai/embedding.service.js";
import {
  ensureCollection,
  resolveActiveCollection,
  _resetCollectionCache,
  searchVectors,
  deleteVectorsByDocumentId,
  deleteVectorsBySchemeId,
} from "../src/modules/ai/vector.service.js";

beforeEach(() => {
  vi.clearAllMocks();
  _resetCollectionCache();
  // Default: base collection exists with matching dimension
  mocks.getCollections.mockResolvedValue({ collections: [{ name: "test-schemes" }] });
  mocks.getCollection.mockResolvedValue({
    config: { params: { vectors: { size: EMBEDDING_DIMENSION, distance: "Cosine" } } },
    payload_schema: {},
  });
  mocks.createCollection.mockResolvedValue(undefined);
  mocks.createPayloadIndex.mockResolvedValue(undefined);
  mocks.upsert.mockResolvedValue(undefined);
  mocks.delete.mockResolvedValue(undefined);
  mocks.query.mockResolvedValue({ points: [{ score: 0.9, payload: { text: "source" } }] });
});

describe("Qdrant vector service", () => {
  // ── Dimension matching ───────────────────────────────────────────────────

  it("uses the base collection when dimensions match", async () => {
    const name = await ensureCollection();

    expect(name).toBe("test-schemes");
    expect(mocks.createCollection).not.toHaveBeenCalled();
  });

  it("creates the base collection when it does not exist yet", async () => {
    mocks.getCollections.mockResolvedValue({ collections: [] });

    const name = await ensureCollection();

    expect(name).toBe("test-schemes");
    expect(mocks.createCollection).toHaveBeenCalledWith("test-schemes", {
      vectors: { size: EMBEDDING_DIMENSION, distance: "Cosine" },
    });
  });

  it("creates a versioned collection when base has incompatible dimension", async () => {
    const wrongDim = EMBEDDING_DIMENSION + 100;
    mocks.getCollection
      // first call: base collection info (wrong dim)
      .mockResolvedValueOnce({
        config: { params: { vectors: { size: wrongDim } } },
      })
      // second call: versioned collection does not exist yet, so getCollections returns only base
      // (handled via getCollections mock — versioned is absent)
      ;
    mocks.getCollections
      .mockResolvedValueOnce({ collections: [{ name: "test-schemes" }] });

    const name = await ensureCollection();

    expect(name).toBe(`test-schemes_v${EMBEDDING_DIMENSION}`);
    expect(mocks.createCollection).toHaveBeenCalledWith(
      `test-schemes_v${EMBEDDING_DIMENSION}`,
      { vectors: { size: EMBEDDING_DIMENSION, distance: "Cosine" } }
    );
    // Base collection must NOT be deleted or recreated
    expect(mocks.delete).not.toHaveBeenCalled();
  });

  it("reuses an already-migrated versioned collection without recreating it", async () => {
    const wrongDim = EMBEDDING_DIMENSION + 100;
    const versionedName = `test-schemes_v${EMBEDDING_DIMENSION}`;
    mocks.getCollections.mockResolvedValue({
      collections: [{ name: "test-schemes" }, { name: versionedName }],
    });
    mocks.getCollection
      .mockResolvedValueOnce({
        config: { params: { vectors: { size: wrongDim } } },
      })
      .mockResolvedValueOnce({
        config: { params: { vectors: { size: EMBEDDING_DIMENSION } } },
      });

    const name = await ensureCollection();

    expect(name).toBe(versionedName);
    expect(mocks.createCollection).not.toHaveBeenCalled();
  });

  it("throws when the versioned collection itself has a wrong dimension", async () => {
    const wrongDim = EMBEDDING_DIMENSION + 100;
    const versionedName = `test-schemes_v${EMBEDDING_DIMENSION}`;
    mocks.getCollections.mockResolvedValue({
      collections: [{ name: "test-schemes" }, { name: versionedName }],
    });
    mocks.getCollection
      .mockResolvedValueOnce({
        config: { params: { vectors: { size: wrongDim } } },
      })
      .mockResolvedValueOnce({
        config: { params: { vectors: { size: wrongDim + 50 } } }, // also wrong
      });

    await expect(ensureCollection()).rejects.toMatchObject({ statusCode: 503 });
  });

  // ── Payload indexes ──────────────────────────────────────────────────────

  it("creates the keyword payload indexes required by vector filters", async () => {
    await ensureCollection();

    expect(mocks.createPayloadIndex.mock.calls.map(([, options]) => options)).toEqual([
      { field_name: "documentId", field_schema: "keyword", wait: true },
      { field_name: "schemeId", field_schema: "keyword", wait: true },
      { field_name: "sourceType", field_schema: "keyword", wait: true },
    ]);
  });

  it("does not throw when payload indexes already exist", async () => {
    mocks.createPayloadIndex.mockRejectedValue(
      Object.assign(new Error("already exists"), { status: 400 })
    );

    await expect(ensureCollection()).resolves.toBeDefined();
  });

  // ── Collection cache ─────────────────────────────────────────────────────

  it("caches the resolved collection name and skips getCollections on subsequent calls", async () => {
    await ensureCollection();
    await ensureCollection();

    // getCollections should only be called once despite two ensureCollection calls
    expect(mocks.getCollections).toHaveBeenCalledTimes(1);
  });

  it("re-queries Qdrant when the cache is force-refreshed", async () => {
    await resolveActiveCollection("test-schemes", EMBEDDING_DIMENSION, false);
    await resolveActiveCollection("test-schemes", EMBEDDING_DIMENSION, true);

    expect(mocks.getCollections).toHaveBeenCalledTimes(2);
  });

  // ── Vector search ────────────────────────────────────────────────────────

  it("applies both scheme and document filters to retrieval", async () => {
    await searchVectors([0.1, 0.2], 3, {
      schemeId: "scheme-1",
      documentId: "document-1",
    });

    expect(mocks.query).toHaveBeenCalledWith("test-schemes", {
      query: [0.1, 0.2],
      limit: 3,
      with_payload: true,
      filter: {
        must: [
          { key: "schemeId", match: { value: "scheme-1" } },
          { key: "documentId", match: { value: "document-1" } },
        ],
      },
    });
  });

  it("supports allowlisted scheme and document IDs with a source type filter", async () => {
    await searchVectors([0.1, 0.2], 6, {
      schemeIds: ["scheme-1", "scheme-2"],
      documentIds: ["document-1", "document-2"],
      sourceType: "document",
    });

    expect(mocks.query).toHaveBeenCalledWith("test-schemes", {
      query: [0.1, 0.2],
      limit: 6,
      with_payload: true,
      filter: {
        must: [
          { key: "schemeId", match: { any: ["scheme-1", "scheme-2"] } },
          { key: "documentId", match: { any: ["document-1", "document-2"] } },
          { key: "sourceType", match: { value: "document" } },
        ],
      },
    });
  });

  // ── Deletion ─────────────────────────────────────────────────────────────

  it("surfaces vector deletion failures instead of reporting success", async () => {
    mocks.delete.mockRejectedValue(new Error("unavailable"));
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => { });

    await expect(deleteVectorsByDocumentId("document-1"))
      .rejects.toMatchObject({ statusCode: 503 });
    expect(errorLog).toHaveBeenCalled();
  });

  it("deletes only scheme-owned vectors when re-indexing scheme metadata", async () => {
    await deleteVectorsBySchemeId("scheme-1");

    expect(mocks.delete).toHaveBeenCalledWith("test-schemes", {
      wait: true,
      filter: {
        must: [{ key: "schemeId", match: { value: "scheme-1" } }],
        must_not: [{ key: "sourceType", match: { value: "document" } }],
      },
    });
  });

  it("tolerates a 404 from Qdrant when deleting document vectors from a missing collection", async () => {
    mocks.delete.mockRejectedValue(Object.assign(new Error("Not found"), { status: 404 }));
    const warnLog = vi.spyOn(console, "warn").mockImplementation(() => { });

    await expect(deleteVectorsByDocumentId("document-1")).resolves.toBeUndefined();
    expect(warnLog).toHaveBeenCalled();
  });

  it("tolerates a 404 from Qdrant when deleting scheme vectors from a missing collection", async () => {
    mocks.delete.mockRejectedValue(Object.assign(new Error("Not found"), { status: 404 }));
    const warnLog = vi.spyOn(console, "warn").mockImplementation(() => { });

    await expect(deleteVectorsBySchemeId("scheme-1")).resolves.toBeUndefined();
    expect(warnLog).toHaveBeenCalled();
  });

  it("surfaces scheme vector deletion failures instead of reporting success", async () => {
    mocks.delete.mockRejectedValue(new Error("connection refused"));
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => { });

    await expect(deleteVectorsBySchemeId("scheme-1"))
      .rejects.toMatchObject({ statusCode: 503 });
    expect(errorLog).toHaveBeenCalled();
  });
});
