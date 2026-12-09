import api from "./api";

export const schemeService = {
  async getSchemes(params = {}) {
    return api.get("/schemes", { params });
  },

  async getAdminSchemes(params = {}) {
    return api.get("/schemes/admin/all", { params });
  },

  async getAdminSchemeById(id) {
    return api.get(`/schemes/admin/${id}`);
  },

  async searchSchemes(params = {}) {
    return api.get("/schemes/search", { params });
  },

  async getSchemeById(id) {
    return api.get(`/schemes/${id}`);
  },

  async createScheme(data) {
    return api.post("/schemes", data);
  },

  async updateScheme(id, data) {
    return api.patch(`/schemes/${id}`, data);
  },

  async reviewScheme(id, data) {
    return api.patch(`/schemes/${id}/review`, data);
  },

  async setSchemeApproval(id, data) {
    return api.patch(`/schemes/${id}/approval`, data);
  },

  async deleteScheme(id) {
    return api.delete(`/schemes/${id}`);
  },
};

export default schemeService;
