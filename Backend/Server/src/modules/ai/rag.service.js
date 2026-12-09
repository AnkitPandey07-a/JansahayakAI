import { createHash } from "crypto";
import { generateEmbedding } from "./embedding.service.js";
import {
  deleteVectorsBySchemeId,
  ensureCollection,
  upsertPoints,
  searchVectors,
} from "./vector.service.js";
import { generateLLMAnswer } from "./ai.service.js";
import { DocumentMetadata } from "./document.model.js";
import Scheme from "../scheme/scheme.model.js";
import { ApiError } from "../../utils/ApiError.js";
import mongoose from "mongoose";
import { withPublicSchemeVisibility } from "../scheme/scheme.visibility.js";

/**
 * Formats a Scheme document or plain object into clean, structured text optimized for RAG.
 * Extracts non-eligibility knowledge fields and excludes internal database metadata.
 *
 * @param {Object} scheme - The scheme Mongoose document or plain JS object
 * @returns {string} Clean, formatted RAG text representation of the scheme
 */
export const formatSchemeForRAG = (scheme) => {
  if (!scheme || typeof scheme !== "object") {
    return "";
  }

  // Convert Mongoose document to plain object if applicable
  const data = typeof scheme.toObject === "function" ? scheme.toObject() : scheme;

  const sections = [];

  // Scheme Name
  if (data.title && typeof data.title === "string" && data.title.trim()) {
    sections.push(`Scheme Name: ${data.title.trim()}`);
  }

  // Description
  if (data.description && typeof data.description === "string" && data.description.trim()) {
    sections.push(`Description:\n${data.description.trim()}`);
  }

  // Ministry
  if (data.ministry && typeof data.ministry === "string" && data.ministry.trim()) {
    sections.push(`Ministry:\n${data.ministry.trim()}`);
  }

  // Category
  if (data.category && typeof data.category === "string" && data.category.trim()) {
    sections.push(`Category:\n${data.category.trim()}`);
  }

  const eligibility = data.eligibility?.toObject?.() || data.eligibility;
  if (eligibility && typeof eligibility === "object") {
    const criteria = [];
    if (eligibility.minAge != null || eligibility.maxAge != null) {
      criteria.push(`Age: ${eligibility.minAge ?? "no minimum"} to ${eligibility.maxAge ?? "no maximum"}`);
    }
    if (eligibility.minIncome != null || eligibility.maxIncome != null) {
      criteria.push(`Annual income: ${eligibility.minIncome ?? "no minimum"} to ${eligibility.maxIncome ?? "no maximum"}`);
    }
    for (const [field, label] of [
      ["gender", "Gender"],
      ["socialCategories", "Social categories"],
      ["states", "States"],
      ["districts", "Districts"],
      ["occupations", "Occupations"],
      ["maritalStatus", "Marital status"],
    ]) {
      const value = eligibility[field];
      if (Array.isArray(value) ? value.length > 0 : value && value !== "Any") {
        criteria.push(`${label}: ${Array.isArray(value) ? value.join(", ") : value}`);
      }
    }
    if (eligibility.disabilityRequired === true) {
      criteria.push("Disability status: required");
    }
    if (criteria.length) sections.push(`Eligibility Criteria:\n${criteria.map((criterion) => `- ${criterion}`).join("\n")}`);
  }

  // Benefits
  if (Array.isArray(data.benefits) && data.benefits.length > 0) {
    const formattedBenefits = data.benefits
      .filter((b) => typeof b === "string" && b.trim())
      .map((b) => `- ${b.trim()}`)
      .join("\n");
    if (formattedBenefits) {
      sections.push(`Benefits:\n${formattedBenefits}`);
    }
  }

  // Required Documents
  if (Array.isArray(data.requiredDocuments) && data.requiredDocuments.length > 0) {
    const formattedDocs = data.requiredDocuments
      .filter((doc) => typeof doc === "string" && doc.trim())
      .map((doc) => `- ${doc.trim()}`)
      .join("\n");
    if (formattedDocs) {
      sections.push(`Required Documents:\n${formattedDocs}`);
    }
  }

  // Application Mode
  if (data.applicationMode && typeof data.applicationMode === "string" && data.applicationMode.trim()) {
    sections.push(`Application Mode:\n${data.applicationMode.trim()}`);
  }

  // Application Link
  if (data.applicationLink && typeof data.applicationLink === "string" && data.applicationLink.trim()) {
    sections.push(`Application Link:\n${data.applicationLink.trim()}`);
  }

  // Application Process
  if (Array.isArray(data.applicationProcess) && data.applicationProcess.length > 0) {
    const formattedProcess = data.applicationProcess
      .filter((step) => typeof step === "string" && step.trim())
      .map((step, index) => `${index + 1}. ${step.trim()}`)
      .join("\n");
    if (formattedProcess) {
      sections.push(`Application Process:\n${formattedProcess}`);
    }
  }

  return sections.join("\n\n");
};

/**
 * Splits text into chunks of maximum size with overlap while respecting word boundaries.
 *
 * @param {string} text - Text string to split
 * @param {number} chunkSize - Maximum characters per chunk
 * @param {number} overlap - Character overlap between consecutive chunks
 * @returns {Array<string>} Array of text chunks
 */
const splitTextWithOverlap = (text, chunkSize, overlap) => {
  const result = [];
  let start = 0;

  while (start < text.length) {
    let end = start + chunkSize;
    if (end >= text.length) {
      result.push(text.slice(start).trim());
      break;
    }

    // Look for natural word boundary (space or newline)
    let boundary = Math.max(
      text.lastIndexOf(" ", end),
      text.lastIndexOf("\n", end)
    );

    if (boundary <= start) {
      boundary = end;
    }

    result.push(text.slice(start, boundary).trim());
    start = boundary - overlap;
    if (start < 0) start = 0;
  }

  return result;
};

/**
 * Chunks a formatted RAG text string into section-aware chunks with attached metadata.
 *
 * @param {string} text - Formatted RAG text string
 * @param {Object} [metadata={}] - Minimal metadata (schemeId, schemeTitle)
 * @param {Object} [options={}] - Chunking options (chunkSize, overlap)
 * @returns {Array<Object>} Array of chunk objects with text and metadata
 */
export const chunkSchemeText = (text, metadata = {}, options = {}) => {
  if (!text || typeof text !== "string" || !text.trim()) {
    return [];
  }

  const chunkSize = options.chunkSize || 500;
  const overlap = options.overlap || 50;
  const schemeId = metadata.schemeId || "";
  const schemeTitle = metadata.schemeTitle || "Untitled Scheme";

  // Split text by section blocks (double newlines before section headers)
  const sectionBlocks = text.split(/\n\n(?=[A-Z][A-Za-z\s]+:)/);
  const chunks = [];

  for (const block of sectionBlocks) {
    const trimmed = block.trim();
    if (!trimmed) continue;

    // Detect section name
    const headerMatch = trimmed.match(/^([A-Z][A-Za-z\s]+):/);
    const sectionName = headerMatch ? headerMatch[1].trim() : (metadata.section || "General");

    if (trimmed.length <= chunkSize) {
      chunks.push({
        text: trimmed,
        metadata: {
          schemeId,
          schemeTitle,
          section: sectionName
        }
      });
    } else {
      const subTexts = splitTextWithOverlap(trimmed, chunkSize, overlap);
      for (const subText of subTexts) {
        chunks.push({
          text: subText,
          metadata: {
            schemeId,
            schemeTitle,
            section: sectionName
          }
        });
      }
    }
  }

  return chunks;
};

/**
 * Converts a Scheme document/object into chunks for RAG vector index ingestion.
 * Combines formatting and section-aware chunking with minimal metadata attached.
 *
 * @param {Object} scheme - Scheme Mongoose document or plain object
 * @param {Object} [options={}] - Chunking options (chunkSize, overlap)
 * @returns {Array<Object>} Array of chunk objects with text and metadata
 */
export const chunkSchemeForRAG = (scheme, options = {}) => {
  if (!scheme || typeof scheme !== "object") {
    return [];
  }

  const data = typeof scheme.toObject === "function" ? scheme.toObject() : scheme;
  const formattedText = formatSchemeForRAG(data);
  const metadata = {
    schemeId: data._id ? String(data._id) : "",
    schemeTitle: data.title ? String(data.title).trim() : "Untitled Scheme"
  };

  return chunkSchemeText(formattedText, metadata, options);
};

const deterministicSchemePointId = (schemeId, chunkIndex) => {
  const hash = createHash("sha256")
    .update(`${schemeId}:${chunkIndex}`)
    .digest()
    .subarray(0, 16);
  hash[6] = (hash[6] & 0x0f) | 0x40;
  hash[8] = (hash[8] & 0x3f) | 0x80;
  const hex = hash.toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
};

/**
 * Reusable ingestion pipeline flow:
 * Converts a Scheme document into RAG text, chunks it, generates embeddings for each chunk,
 * ensures the vector collection exists, and stores vector points into Qdrant.
 *
 * @param {Object} scheme - Scheme document or object
 * @returns {Promise<Object>} Summary of ingestion result including count of stored points
 */
export const ingestSchemeToVectorDB = async (scheme) => {
  if (!scheme || typeof scheme !== "object") {
    throw new Error("Invalid scheme provided for vector DB ingestion.");
  }

  // 1. Ensure Qdrant collection exists
  await ensureCollection();

  // 2. Chunk scheme document
  const chunks = chunkSchemeForRAG(scheme);
  if (chunks.length === 0) {
    if (scheme._id) await deleteVectorsBySchemeId(String(scheme._id));
    return { ingestedChunks: 0, points: [] };
  }

  // 3. Generate embeddings and prepare Qdrant vector points
  const points = [];
  for (const [index, chunk] of chunks.entries()) {
    const vector = await generateEmbedding(chunk.text, "passage");
    points.push({
      id: deterministicSchemePointId(
        chunk.metadata.schemeId || chunk.metadata.schemeTitle,
        index
      ),
      vector,
      payload: {
        schemeId: chunk.metadata.schemeId,
        schemeTitle: chunk.metadata.schemeTitle,
        sourceType: "scheme",
        section: chunk.metadata.section,
        text: chunk.text
      }
    });
  }

  // 4. Upsert points to vector DB
  if (scheme._id) await deleteVectorsBySchemeId(String(scheme._id));
  await upsertPoints(points);

  return {
    ingestedChunks: points.length,
    points
  };
};

/**
 * Performs semantic knowledge retrieval from Qdrant vector database for a natural language user query.
 * Applies configurable similarity threshold, validates document/scheme active status, and enriches
 * chunks with complete metadata (document title, section, version, publication date, application link).
 *
 * @param {string} queryText - Natural language user query
 * @param {number} [limit=5] - Number of relevant chunks to retrieve
 * @param {Object} [filterOptions={}] - Optional filters (e.g. { schemeId, documentId, minScore })
 * @returns {Promise<Array<Object>>} Verified chunk objects with similarity score and metadata
 */
export const searchSchemeKnowledge = async (queryText, limit = 5, filterOptions = {}) => {
  if (!queryText || typeof queryText !== "string" || !queryText.trim()) {
    return [];
  }

  for (const key of ["schemeId", "documentId"]) {
    if (filterOptions[key] && !mongoose.Types.ObjectId.isValid(filterOptions[key])) {
      throw new ApiError(400, `Invalid ${key === "schemeId" ? "scheme" : "document"} ID`);
    }
  }
  if (filterOptions.schemeIds && (
    !Array.isArray(filterOptions.schemeIds) ||
    filterOptions.schemeIds.some((id) => !mongoose.Types.ObjectId.isValid(id))
  )) {
    throw new ApiError(400, "Invalid scheme IDs");
  }

  const schemeFilter = {};
  if (filterOptions.schemeId) schemeFilter._id = filterOptions.schemeId;
  else if (filterOptions.schemeIds) schemeFilter._id = { $in: filterOptions.schemeIds };
  const publishedSchemes = await Scheme.find(withPublicSchemeVisibility(schemeFilter)).select("_id");
  if (publishedSchemes.length === 0) {
    return [];
  }

  const publishedSchemeIds = publishedSchemes.map((scheme) => String(scheme._id));
  let completedDocuments = [];
  if (!filterOptions.documentId) {
    const documentQuery = {
      schemeId: { $in: publishedSchemes.map((scheme) => scheme._id) },
      isDeleted: { $ne: true },
      status: "completed",
    };
    completedDocuments = await DocumentMetadata.find(documentQuery).select("_id schemeId");
  } else {
    completedDocuments = await DocumentMetadata.find({
      _id: filterOptions.documentId,
      schemeId: { $in: publishedSchemes.map((scheme) => scheme._id) },
      isDeleted: { $ne: true },
      status: "completed",
    }).select("_id schemeId");
  }
  const completedSchemeIds = [...new Set(
    completedDocuments.map((document) => String(document.schemeId))
  )];

  // 1. Generate query embedding
  const queryVector = await generateEmbedding(queryText, "query");

  // 2. Search official documents and indexed scheme records independently.
  const searchTasks = [];
  if (completedDocuments.length) {
    searchTasks.push(searchVectors(queryVector, limit, {
      schemeIds: completedSchemeIds.filter((id) => publishedSchemeIds.includes(id)),
      documentIds: completedDocuments.map((document) => String(document._id)),
      sourceType: "document",
    }));
  }
  if (!filterOptions.documentId) {
    searchTasks.push(searchVectors(queryVector, limit, {
      schemeIds: publishedSchemeIds,
      sourceType: "scheme",
    }));
  }
  const searchResults = (await Promise.all(searchTasks)).flat()
    .sort((left, right) => (right.score ?? 0) - (left.score ?? 0))
    .slice(0, limit);
  if (!searchResults || searchResults.length === 0) {
    return [];
  }

  // 3. Filter by similarity score threshold (default 0.35)
  const minScoreThreshold = filterOptions.minScore ?? 0.35;
  const filteredResults = searchResults.filter((r) => (r.score ?? 1) >= minScoreThreshold);
  if (filteredResults.length === 0) {
    return [];
  }

  // 4. Collect document and scheme IDs to verify active status in MongoDB
  const docIds = [...new Set(filteredResults.map((r) => r.payload?.documentId).filter(Boolean))];
  const schemeIds = [...new Set(filteredResults.map((r) => r.payload?.schemeId).filter(Boolean))];

  const [activeDocs, activeSchemes] = await Promise.all([
    docIds.length > 0
      ? DocumentMetadata.find({ _id: { $in: docIds } })
          .select("title documentType originalName createdAt version status")
          .lean()
      : [],
    schemeIds.length > 0
      ? Scheme.find(withPublicSchemeVisibility({ _id: { $in: schemeIds } }))
          .select("title category ministry status applicationMode applicationLink")
          .lean()
      : [],
  ]);

  const docMap = new Map(activeDocs.map((d) => [String(d._id), d]));
  const schemeMap = new Map(activeSchemes.map((s) => [String(s._id), s]));

  // 5. Exclude chunks from deleted/missing documents or soft-deleted schemes
  const verifiedChunks = [];

  for (const item of filteredResults) {
    const payload = item.payload || {};
    const docId = payload.documentId ? String(payload.documentId) : null;
    const sId = payload.schemeId ? String(payload.schemeId) : null;

    // If chunk came from an uploaded document, check that document exists and is completed
    const sourceType = payload.sourceType || (docId ? "document" : "scheme");
    const doc = docId ? docMap.get(docId) : null;
    if (sourceType === "document" && (!doc || doc.status !== "completed")) {
      continue; // Exclude unindexed or deleted document chunks
    }

    // If chunk belongs to a scheme, verify scheme exists and is active/not deleted
    const scheme = sId ? schemeMap.get(sId) : null;
    if (sId && !scheme) {
      continue; // Exclude deleted scheme chunks
    }

    verifiedChunks.push({
      score: Math.round((item.score ?? 0) * 100) / 100,
      chunkId: payload.chunkId || String(item.id || ""),
      chunkIndex: payload.chunkIndex ?? 0,
      documentId: docId || "",
      documentTitle: doc?.title || doc?.originalName || payload.schemeTitle || "Official Document",
      documentType: doc?.documentType || (sourceType === "scheme" ? "Scheme" : "PDF"),
      version: doc?.version ?? payload.version ?? 1,
      publishedAt: doc?.createdAt ? new Date(doc.createdAt).toISOString() : null,
      schemeId: sId || "",
      schemeTitle: scheme?.title || payload.schemeTitle || "Government Scheme",
      schemeStatus: scheme?.status || "Active",
      sourceType,
      applicationLink: scheme?.applicationLink || null,
      applicationMode: scheme?.applicationMode || null,
      section: payload.section || "General",
      text: payload.text || "",
    });
  }

  return verifiedChunks;
};

/**
 * Complete RAG Flow Orchestration:
 * Validates question, performs semantic Qdrant search, constructs context, and generates grounded LLM answer.
 *
 * @param {Object} params
 * @param {string} params.question - Citizen query text
 * @param {string} [params.schemeId] - Optional scheme ID to restrict search
 * @returns {Promise<Object>} Grounded answer and sources
 */
export const answerCitizenQuestion = async ({ question, schemeId, documentId }) => {
  // Input Validation
  if (!question || typeof question !== "string" || !question.trim()) {
    throw new ApiError(400, "Question is required");
  }

  const trimmedQuestion = question.trim();

  if (trimmedQuestion.length > 1000) {
    throw new ApiError(400, "Question is too long (maximum 1000 characters)");
  }

  const lowerQ = trimmedQuestion.toLowerCase();

  // Part 6 Rule: Check if question asks for an eligibility decision ("Am I eligible?", "Check my eligibility")
  if (lowerQ.includes("am i eligible") || lowerQ.includes("is user eligible") || lowerQ.includes("my eligibility")) {
    return {
      answer: "Eligibility for government schemes is determined separately by JanSahayak AI's Eligibility Engine based on your specific profile details (age, income, occupation, category, state). Please use the Eligibility Engine section to check your eligibility status.",
      sources: []
    };
  }

  // Part 8 Rule: Check for non-scheme general questions like weather
  const isIrrelevantQuery = lowerQ.includes("weather") || lowerQ.includes("score") || lowerQ.includes("movie") || lowerQ.includes("cricket");
  if (isIrrelevantQuery) {
    return {
      answer: "I can only assist with official Indian government schemes, citizen eligibility, and public service procedures.",
      sources: []
    };
  }

  // Filter options for Qdrant
  const filterOptions = {};
  if (schemeId && String(schemeId).trim()) {
    if (!/^[a-f\d]{24}$/i.test(String(schemeId).trim())) {
      throw new ApiError(400, "Invalid scheme ID");
    }
    filterOptions.schemeId = String(schemeId).trim();
  }
  if (documentId && String(documentId).trim()) {
    if (!/^[a-f\d]{24}$/i.test(String(documentId).trim())) {
      throw new ApiError(400, "Invalid document ID");
    }
    filterOptions.documentId = String(documentId).trim();
  }

  // Search Qdrant Vector DB
  const searchResults = await searchSchemeKnowledge(trimmedQuestion, 3, filterOptions);

  // Handle No Relevant Context
  if (!searchResults || searchResults.length === 0) {
    return {
      answer: "I could not find enough information about this in the available scheme data.",
      sources: []
    };
  }

  // Generate Grounded Answer with LLM
  const result = await generateLLMAnswer(trimmedQuestion, searchResults);

  // Clean sources payload (no raw vector floats or DB metadata)
  const sources = searchResults.map((r) => ({
    documentTitle: r.documentTitle,
    schemeId: r.schemeId,
    documentId: r.documentId,
    schemeTitle: r.schemeTitle,
    section: r.section,
    version: r.version,
    publishedAt: r.publishedAt,
    applicationLink: r.applicationLink,
    score: r.score
  }));

  return {
    answer: result.answer || result.statusMessage || "The available official documents do not establish this information.",
    aiExplanationAvailable: result.aiExplanationAvailable,
    statusMessage: result.statusMessage,
    sources
  };
};
