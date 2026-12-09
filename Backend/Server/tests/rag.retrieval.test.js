import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  generateEmbedding: vi.fn(),
  searchVectors: vi.fn(),
  generateLLMAnswer: vi.fn(),
  deleteVectorsBySchemeId: vi.fn(),
  ensureCollection: vi.fn(),
  upsertPoints: vi.fn(),
  schemeFind: vi.fn(),
  documentsFind: vi.fn(),
}));

vi.mock("../src/modules/ai/embedding.service.js", () => ({
  generateEmbedding: (...args) => mocks.generateEmbedding(...args),
}));

vi.mock("../src/modules/ai/vector.service.js", () => ({
  ensureCollection: (...args) => mocks.ensureCollection(...args),
  upsertPoints: (...args) => mocks.upsertPoints(...args),
  deleteVectorsBySchemeId: (...args) => mocks.deleteVectorsBySchemeId(...args),
  searchVectors: (...args) => mocks.searchVectors(...args),
}));

vi.mock("../src/modules/ai/ai.service.js", () => ({
  generateLLMAnswer: (...args) => mocks.generateLLMAnswer(...args),
}));

vi.mock("../src/modules/scheme/scheme.model.js", () => ({
  default: {
    find: (...args) => mocks.schemeFind(...args),
  },
}));

vi.mock("../src/modules/ai/document.model.js", () => ({
  DocumentMetadata: {
    find: (...args) => mocks.documentsFind(...args),
  },
}));

import {
  answerCitizenQuestion,
  ingestSchemeToVectorDB,
  searchSchemeKnowledge,
} from "../src/modules/ai/rag.service.js";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.generateEmbedding.mockResolvedValue([0.1, 0.2]);
  mocks.searchVectors.mockImplementation(async (_vector, _limit, filters) =>
    filters.sourceType === "scheme"
      ? [{
          score: 0.75,
          payload: {
            schemeId: "507f1f77bcf86cd799439012",
            schemeTitle: "Sample Scheme",
            sourceType: "scheme",
            section: "Eligibility Criteria",
            text: "Age: 18 to 60.",
          },
        }]
      : [{
          score: 0.92,
          payload: {
            documentId: "507f1f77bcf86cd799439011",
            schemeId: "507f1f77bcf86cd799439012",
            schemeTitle: "Sample Scheme",
            sourceType: "document",
            section: "Benefits",
            text: "Verified benefit details.",
          },
        }]
  );
  mocks.generateLLMAnswer.mockResolvedValue({
    answer: "The document states the benefit.",
    aiExplanationAvailable: true,
  });
  mocks.ensureCollection.mockResolvedValue(undefined);
  mocks.upsertPoints.mockResolvedValue(undefined);
  mocks.deleteVectorsBySchemeId.mockResolvedValue(undefined);
  const makeQuery = (result) => {
    const query = {
      select: vi.fn(() => query),
      lean: vi.fn(() => Promise.resolve(result)),
      then: (resolve, reject) => Promise.resolve(result).then(resolve, reject),
    };
    return query;
  };
  mocks.schemeFind.mockImplementation((filter) => makeQuery(
    filter?._id?.$in
      ? [{
          _id: "507f1f77bcf86cd799439012",
          title: "Sample Scheme",
          status: "Active",
        }]
      : [{ _id: "507f1f77bcf86cd799439012" }]
  ));
  mocks.documentsFind.mockImplementation((filter) => makeQuery(
    filter?._id?.$in
      ? [{
          _id: "507f1f77bcf86cd799439011",
          title: "Sample document",
          status: "completed",
        }]
      : [{
          _id: "507f1f77bcf86cd799439011",
          schemeId: "507f1f77bcf86cd799439012",
        }]
  ));
});

describe("RAG retrieval and source attribution", () => {
  it("maps Qdrant payload metadata to retrievable source records", async () => {
    const sources = await searchSchemeKnowledge("What are the benefits?");
    expect(sources[0]).toMatchObject({
      documentId: "507f1f77bcf86cd799439011",
      schemeId: "507f1f77bcf86cd799439012",
      schemeTitle: "Sample Scheme",
      section: "Benefits",
      text: "Verified benefit details.",
      score: 0.92,
    });
  });

  it("filters by scheme and document and attributes the answer to retrieved sources", async () => {
    const result = await answerCitizenQuestion({
      question: "What are the benefits?",
      schemeId: "507f1f77bcf86cd799439012",
      documentId: "507f1f77bcf86cd799439011",
    });

    expect(mocks.searchVectors).toHaveBeenCalledWith([0.1, 0.2], 3, {
      schemeIds: ["507f1f77bcf86cd799439012"],
      documentIds: ["507f1f77bcf86cd799439011"],
      sourceType: "document",
    });
    expect(result.answer).toBe("The document states the benefit.");
    expect(result.aiExplanationAvailable).toBe(true);
    expect(result.sources[0]).toMatchObject({
      documentId: "507f1f77bcf86cd799439011",
      schemeTitle: "Sample Scheme",
      section: "Benefits",
    });
  });

  it("responds safely when retrieval is empty", async () => {
    mocks.searchVectors.mockResolvedValue([]);

    const result = await answerCitizenQuestion({ question: "What are the benefits?" });

    expect(result.answer).toBe("I could not find enough information about this in the available scheme data.");
    expect(result.sources).toEqual([]);
    expect(mocks.generateLLMAnswer).not.toHaveBeenCalled();
  });

  it("does not retrieve document vectors for unpublished schemes", async () => {
    const query = {
      select: vi.fn(),
      then: (resolve, reject) => Promise.resolve([]).then(resolve, reject),
    };
    query.select.mockReturnValue(query);
    mocks.schemeFind.mockReturnValue(query);

    await expect(searchSchemeKnowledge("What are the benefits?")).resolves.toEqual([]);
    expect(mocks.generateEmbedding).not.toHaveBeenCalled();
    expect(mocks.searchVectors).not.toHaveBeenCalled();
  });

  it("restricts retrieval to completed documents attached to published schemes", async () => {
    await searchSchemeKnowledge("What are the benefits?");

    expect(mocks.schemeFind).toHaveBeenCalledWith({
      isDeleted: { $ne: true },
      status: "Active",
      isActive: true,
      approvalStatus: "approved",
    });
    expect(mocks.documentsFind).toHaveBeenCalledWith({
      schemeId: { $in: ["507f1f77bcf86cd799439012"] },
      isDeleted: { $ne: true },
      status: "completed",
    });
  });

  it("retrieves published scheme content through RAG even without an indexed PDF", async () => {
    mocks.documentsFind.mockImplementation(() => ({
      select: vi.fn().mockResolvedValue([]),
    }));

    const sources = await searchSchemeKnowledge("Who can apply?");

    expect(mocks.searchVectors).toHaveBeenCalledWith([0.1, 0.2], 5, {
      schemeIds: ["507f1f77bcf86cd799439012"],
      sourceType: "scheme",
    });
    expect(sources).toEqual([
      expect.objectContaining({
        sourceType: "scheme",
        documentType: "Scheme",
        schemeId: "507f1f77bcf86cd799439012",
        section: "Eligibility Criteria",
      }),
    ]);
  });

  it("rejects malformed metadata filters", async () => {
    await expect(answerCitizenQuestion({
      question: "What are the benefits?",
      documentId: "not-an-object-id",
    })).rejects.toMatchObject({ statusCode: 400 });
  });

  it("uses stable scheme vector IDs and removes stale scheme vectors before re-indexing", async () => {
    const scheme = {
      _id: "507f1f77bcf86cd799439012",
      title: "Sample Scheme",
      description: "A verified scheme description.",
      ministry: "Test Ministry",
      category: "Other",
    };

    await ingestSchemeToVectorDB(scheme);
    await ingestSchemeToVectorDB(scheme);

    const firstPoints = mocks.upsertPoints.mock.calls[0][0];
    const secondPoints = mocks.upsertPoints.mock.calls[1][0];
    expect(firstPoints.map((point) => point.id)).toEqual(secondPoints.map((point) => point.id));
    expect(firstPoints[0].payload.sourceType).toBe("scheme");
    expect(mocks.deleteVectorsBySchemeId).toHaveBeenCalledTimes(2);
  });
});
