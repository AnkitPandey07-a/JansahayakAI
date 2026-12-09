import api from "./api";

export const eligibilityService = {
  async getMyEligibleSchemes() {
    const response = await api.get("/eligibility/my-schemes");
    return response;
  },

  async checkEligibility(schemeId) {
    const response = await api.get(`/eligibility/${schemeId}`);
    return response;
  },

  async checkFullEligibility(schemeId) {
    const response = await api.post(`/eligibility/${schemeId}/check`);
    return response;
  },
};

export default eligibilityService;
