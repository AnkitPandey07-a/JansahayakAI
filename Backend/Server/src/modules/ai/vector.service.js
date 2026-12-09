import crypto from "crypto";
import { qdrantClient, QDRANT_COLLECTION_NAME } from "../../config/qdrant.js";
import { EMBEDDING_DIMENSION } from "./embedding.service.js";
import { DocumentChunk } from "./chunk.model.js";
import { ApiError } from "../../utils/ApiError.js";

/**
 * Generates a deterministic RFC 4122 compliant UUID v4 string from a MongoDB ObjectId or unique string.
 * Ensures idempotent Qdrant point IDs for identical chunks.
 *
 * @param {string|Object} chunkId - MongoDB ObjectId or unique identifier
 * @returns {string} Standard 36-character UUID string
 */
export const generateDeterministicPointId = (chunkId) => {
  const hash = crypto.createHash("md5").update(String(chunkId)).digest("hex");
  const p1 = hash.slice(0, 8);
  const p2 = hash.slice(8, 12);
  const p3 = "4" + hash.slice(13, 16);
  const p4 = ((parseInt(hash.slice(16, 18), 16) & 0x3f) | 0x80).toString(16).padStart(2, "0") + hash.slice(18, 20);
  const p5 = hash.slice(20, 32);
  return `${p1}-${p2}-${p3}-${p4}-${p5}`;
};

// ─── Active collection resolution ───────────────────────────────────────────
//
// The active collection name is determined once and cached.  It equals the
// base name when the existing collection's vector dimension matches
// EMBEDDING_DIMENSION; otherwise a versioned name
// (`<base>_v<dim>`, e.g. `scheme_knowledge_v384`) is used so the old
// collection and its data are never silently deleted.
//
// All callers (upsert, search, delete) go through resolveActiveCollection()
// so the entire service remains consistent after a migration.

let _resolvedCollectionName = null;

/**
 * Returns the canonical collection name that this embedding dimension should
 * write to.  Creates the collection if it does not exist yet.  When the base
 * collection already exists with a different dimension a versioned collection
 * is used instead — the old collection is left intact.
 *
 * @param {string}  [baseName=QDRANT_COLLECTION_NAME]
 * @param {number}  [vectorSize=EMBEDDING_DIMENSION]
 * @param {boolean} [forceRefresh=false]  - bypass the module-level cache
 * @returns {Promise<string>} The collection name that is ready to use
 */
export const resolveActiveCollection = async (
  baseName = QDRANT_COLLECTION_NAME,
  vectorSize = EMBEDDING_DIMENSION,
  forceRefresh = false
) => {
  if (_resolvedCollectionName && !forceRefresh) return _resolvedCollectionName;

  const collections = await qdrantClient.getCollections();
  const existingNames = new Set((collections.collections || []).map((c) => c.name));

  // ── Case 1: base collection does not exist yet ───────────────────────────
  if (!existingNames.has(baseName)) {
    await _createCollection(baseName, vectorSize);
    _resolvedCollectionName = baseName;
    return baseName;
  }

  // ── Case 2: base collection exists – check dimension ────────────────────
  const info = await qdrantClient.getCollection(baseName);
  const existingSize = _extractVectorSize(info);

  if (existingSize === vectorSize) {
    // Perfect match – use the base collection as-is.
    _resolvedCollectionName = baseName;
    return baseName;
  }

  // ── Case 3: dimension mismatch – create a versioned collection ───────────
  //
  // We NEVER delete or overwrite the base collection.  A versioned name
  // preserves existing data while allowing the new dimension to be served.
  //
  const versionedName = `${baseName}_v${vectorSize}`;
  console.warn(
    `[Qdrant] Collection '${baseName}' has dimension ${existingSize} ` +
    `but the embedding model produces ${vectorSize}-dim vectors. ` +
    `Using versioned collection '${versionedName}' to preserve existing data.`
  );

  if (!existingNames.has(versionedName)) {
    await _createCollection(versionedName, vectorSize);
  } else {
    // Versioned collection already exists – verify its dimension.
    const vInfo = await qdrantClient.getCollection(versionedName);
    const vSize = _extractVectorSize(vInfo);
    if (vSize !== vectorSize) {
      throw new ApiError(
        503,
        `Versioned collection '${versionedName}' has dimension ${vSize}, expected ${vectorSize}. ` +
        `Manual intervention required.`
      );
    }
  }

  _resolvedCollectionName = versionedName;
  return versionedName;
};

/** @internal  Reset the cached collection name (used in tests). */
export const _resetCollectionCache = () => { _resolvedCollectionName = null; };

// ─── Helpers ─────────────────────────────────────────────────────────────────

const _extractVectorSize = (collectionInfo) => {
  const vectors = collectionInfo?.config?.params?.vectors;
  if (!vectors) return null;
  if (typeof vectors.size === "number") return vectors.size;
  // Named-vector format: { default: { size: N } }
  const first = Object.values(vectors)[0];
  return typeof first?.size === "number" ? first.size : null;
};

const _createCollection = async (name, vectorSize) => {
  await qdrantClient.createCollection(name, {
    vectors: { size: vectorSize, distance: "Cosine" },
  });
  console.log(`[Qdrant] Collection '${name}' created (dim=${vectorSize}).`);
};

const _ensurePayloadIndexes = async (collectionName) => {
  for (const fieldName of ["documentId", "schemeId", "sourceType"]) {
    try {
      await qdrantClient.createPayloadIndex(collectionName, {
        field_name: fieldName,
        field_schema: "keyword",
        wait: true,
      });
    } catch (error) {
      // Qdrant returns a 4xx when the index already exists – that is not
      // an error from our perspective.
      const msg = String(error?.message || "").toLowerCase();
      const isAlreadyExists =
        error?.status === 400 ||
        msg.includes("already exists") ||
        msg.includes("duplicate") ||
        msg.includes("conflict");
      if (!isAlreadyExists) {
        throw error;
      }
    }
  }
};

// ─── Public API ──────────────────────────────────────────────────────────────

/**
 * Ensures a Qdrant collection ready to serve vectors of `vectorSize` dimensions.
 *
 * Behaviour:
 *  • If the base collection does not exist → creates it.
 *  • If the base collection exists with a matching dimension → uses it.
 *  • If the base collection has a different dimension → creates a versioned
 *    collection and uses that; the original is left intact.
 *  • Also creates the three keyword payload indexes (idempotent).
 *
 * @param {string} [collectionName=QDRANT_COLLECTION_NAME]
 * @param {number} [vectorSize=EMBEDDING_DIMENSION]
 * @returns {Promise<string>} The collection name that is ready to use
 */
export const ensureCollection = async (
  collectionName = QDRANT_COLLECTION_NAME,
  vectorSize = EMBEDDING_DIMENSION
) => {
  try {
    const active = await resolveActiveCollection(collectionName, vectorSize);
    await _ensurePayloadIndexes(active);
    return active;
  } catch (error) {
    console.error(`[Qdrant] Collection initialization failed: ${error.message}`);
    if (error instanceof ApiError) throw error;
    throw new ApiError(503, `Vector Database connection error: ${error.message}`);
  }
};

/**
 * Upserts a batch of points into the active Qdrant collection.
 *
 * @param {Array<Object>} points - [{ id, vector, payload }]
 * @param {string} [collectionName=QDRANT_COLLECTION_NAME]
 * @param {number} [batchSize=100]
 */
export const upsertPoints = async (
  points,
  collectionName = QDRANT_COLLECTION_NAME,
  batchSize = 100
) => {
  if (!Array.isArray(points) || points.length === 0) return;

  try {
    const active = await resolveActiveCollection(collectionName);
    for (let i = 0; i < points.length; i += batchSize) {
      const batch = points.slice(i, i + batchSize);
      await qdrantClient.upsert(active, { wait: true, points: batch });
    }
  } catch (error) {
    console.error(`[Qdrant] Upsert points failed: ${error.message}`);
    throw new ApiError(503, `Vector Database (Qdrant) upsert failed: ${error.message}`);
  }
};

/**
 * Indexes document chunks with embeddings into Qdrant and marks them vectorized in MongoDB.
 *
 * @param {Array<Object>} chunks - DocumentChunk records with embeddings
 * @param {Object} documentMetadata - Parent DocumentMetadata record
 * @param {Object} [options]
 * @returns {Promise<{ indexedCount: number }>}
 */
export const indexDocumentChunksInQdrant = async (
  chunks,
  documentMetadata,
  options = {}
) => {
  if (!Array.isArray(chunks) || chunks.length === 0) return { indexedCount: 0 };

  const baseCollection = options.collectionName || QDRANT_COLLECTION_NAME;

  // Resolve the collection and ensure it exists before validating chunks.
  const active = await ensureCollection(baseCollection, EMBEDDING_DIMENSION);

  // Validate each chunk's embedding against EMBEDDING_DIMENSION (not the
  // resolved size) so that stale chunks with wrong-dimension embeddings are
  // caught early with a clear error rather than a silent Qdrant rejection.
  const points = [];
  const chunkIdsToUpdate = [];

  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i];
    const vector = chunk.embedding;

    if (!Array.isArray(vector) || vector.length !== EMBEDDING_DIMENSION) {
      throw new ApiError(
        500,
        `Chunk ${chunk._id} (index ${chunk.chunkIndex ?? i}) has an embedding of ` +
        `length ${vector?.length ?? 0}; expected ${EMBEDDING_DIMENSION}. ` +
        `Re-embed the document before indexing.`
      );
    }

    const pointId = generateDeterministicPointId(chunk._id);
    points.push({
      id: pointId,
      vector,
      payload: {
        chunkId: String(chunk._id),
        documentId: String(documentMetadata._id),
        schemeId: chunk.schemeId
          ? String(chunk.schemeId)
          : documentMetadata.schemeId
            ? String(documentMetadata.schemeId)
            : null,
        schemeTitle: chunk.schemeTitle || documentMetadata.title || "",
        chunkIndex: chunk.chunkIndex,
        section: chunk.section || "",
        text: chunk.text,
        charCount: chunk.charCount || chunk.text.length,
        version: documentMetadata.version || 1,
      },
    });
    chunkIdsToUpdate.push(chunk._id);
  }

  await upsertPoints(points, active);

  await DocumentChunk.updateMany(
    { _id: { $in: chunkIdsToUpdate } },
    { $set: { vectorized: true, vectorizedAt: new Date() } }
  );

  console.log(
    `[Qdrant] Indexed ${points.length} chunk(s) for document ${documentMetadata._id} ` +
    `into '${active}'.`
  );

  return { indexedCount: points.length };
};

/**
 * Deletes all vector points for a documentId.
 * Tolerates a missing or dimension-mismatched collection (no vectors to delete there).
 *
 * @param {string} documentId
 * @param {string} [collectionName=QDRANT_COLLECTION_NAME]
 */
export const deleteVectorsByDocumentId = async (
  documentId,
  collectionName = QDRANT_COLLECTION_NAME
) => {
  if (!documentId) return;

  let active;
  try {
    active = await resolveActiveCollection(collectionName);
  } catch (error) {
    // If we cannot even resolve a collection (e.g. Qdrant is down) propagate.
    console.error(`[Qdrant] Cannot resolve collection for deletion: ${error.message}`);
    throw new ApiError(503, `Vector Database (Qdrant) point deletion failed: ${error.message}`);
  }

  try {
    await qdrantClient.delete(active, {
      wait: true,
      filter: {
        must: [{ key: "documentId", match: { value: String(documentId) } }],
      },
    });
    console.log(`[Qdrant] Deleted vector points for documentId: ${documentId}`);
  } catch (error) {
    // 404 means the collection or points do not exist — that is not an error.
    if (
      error?.status === 404 ||
      String(error?.message || "").toLowerCase().includes("doesn't exist") ||
      String(error?.message || "").toLowerCase().includes("not found")
    ) {
      console.warn(`[Qdrant] Collection '${active}' not found; no points to delete.`);
      return;
    }
    console.error(`[Qdrant] Failed to delete vector points for documentId '${documentId}': ${error.message}`);
    throw new ApiError(503, `Vector Database (Qdrant) point deletion failed: ${error.message}`);
  }
};

/**
 * Deletes scheme-owned vector points (excludes document-sourced vectors).
 * Tolerates a missing or dimension-mismatched collection.
 *
 * @param {string} schemeId
 * @param {string} [collectionName=QDRANT_COLLECTION_NAME]
 */
export const deleteVectorsBySchemeId = async (
  schemeId,
  collectionName = QDRANT_COLLECTION_NAME
) => {
  if (!schemeId) return;

  let active;
  try {
    active = await resolveActiveCollection(collectionName);
  } catch (error) {
    console.error(`[Qdrant] Cannot resolve collection for scheme deletion: ${error.message}`);
    throw new ApiError(503, "Vector database service is currently unavailable.");
  }

  try {
    await qdrantClient.delete(active, {
      wait: true,
      filter: {
        must: [{ key: "schemeId", match: { value: String(schemeId) } }],
        must_not: [{ key: "sourceType", match: { value: "document" } }],
      },
    });
  } catch (error) {
    // 404 means the collection or points do not exist — that is not an error.
    if (
      error?.status === 404 ||
      String(error?.message || "").toLowerCase().includes("doesn't exist") ||
      String(error?.message || "").toLowerCase().includes("not found")
    ) {
      console.warn(`[Qdrant] Collection '${active}' not found; no scheme vectors to delete.`);
      return;
    }
    console.error(`Qdrant delete points for scheme '${schemeId}' failed: ${error.message}`);
    throw new ApiError(503, "Vector database service is currently unavailable.");
  }
};

/**
 * Performs vector similarity search against the active Qdrant collection.
 *
 * @param {Array<number>} queryVector
 * @param {number} [limit=5]
 * @param {Object} [filterOptions={}]
 * @param {string} [collectionName=QDRANT_COLLECTION_NAME]
 * @returns {Promise<Array<Object>>}
 */
export const searchVectors = async (
  queryVector,
  limit = 5,
  filterOptions = {},
  collectionName = QDRANT_COLLECTION_NAME
) => {
  if (!queryVector || !Array.isArray(queryVector)) return [];

  try {
    const active = await resolveActiveCollection(collectionName);
    const queryParams = {
      query: queryVector,
      limit,
      with_payload: true,
    };

    const must = [];
    for (const [singularKey, pluralKey] of [
      ["schemeId", "schemeIds"],
      ["documentId", "documentIds"],
    ]) {
      const values = filterOptions?.[pluralKey];
      if (Array.isArray(values) && values.length > 0) {
        must.push({ key: singularKey, match: { any: values.map(String) } });
      } else if (filterOptions?.[singularKey]) {
        must.push({ key: singularKey, match: { value: String(filterOptions[singularKey]) } });
      }
    }
    if (filterOptions?.sourceType) {
      must.push({ key: "sourceType", match: { value: String(filterOptions.sourceType) } });
    }
    if (must.length) queryParams.filter = { must };

    const results = await qdrantClient.query(active, queryParams);
    return results?.points || results || [];
  } catch (error) {
    console.error(`[Qdrant] Search query failed: ${error.message}`);
    throw new ApiError(503, "Vector database service is currently unavailable.");
  }
};
