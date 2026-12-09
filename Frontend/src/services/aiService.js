import api from "./api";

export const aiService = {
  async chat({ message, question, conversationId, schemeId }) {
    const response = await api.post("/ai/chat", {
      message: message || question,
      conversationId,
      schemeId,
    });
    return response;
  },

  async askAI({ question, schemeId }) {
    const response = await api.post("/ai/ask", {
      question,
      schemeId,
    });
    return response;
  },

  async uploadDocument(formData) {
    // formData includes 'document' file, 'title', 'schemeId', 'documentType'
    const response = await api.post("/ai/documents/upload", formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });
    return response;
  },

  async getDocuments(schemeId) {
    const response = await api.get("/ai/documents", {
      params: schemeId ? { schemeId } : {},
    });
    return response;
  },

  async getDocumentStatus(documentId) {
    const response = await api.get(`/ai/documents/${documentId}/status`);
    return response;
  },

  async getDocumentChunks(documentId) {
    const response = await api.get(`/ai/documents/${documentId}/chunks`);
    return response;
  },

  async reindexDocument(documentId) {
    const response = await api.post(`/ai/documents/${documentId}/reindex`);
    return response;
  },

  async deleteDocument(documentId) {
    const response = await api.delete(`/ai/documents/${documentId}`);
    return response;
  },
};

export default aiService;
