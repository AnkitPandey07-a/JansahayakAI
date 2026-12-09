import api from "./api";

export const grievanceService = {
  async createGrievance(data) {
    const response = await api.post("/grievance", data);
    return response;
  },

  async getMyGrievances() {
    const response = await api.get("/grievance/my");
    return response;
  },

  async getGrievanceById(id) {
    const response = await api.get(`/grievance/${id}`);
    return response;
  },
};

export default grievanceService;
