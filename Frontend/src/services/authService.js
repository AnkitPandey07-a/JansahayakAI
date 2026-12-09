import api from "./api";

export const authService = {
  async register(data) {
    // data: { fullName, email, phone, password }
    const response = await api.post("/auth/register", data);
    return response;
  },

  async login(data) {
    // data: { email, password }
    const response = await api.post("/auth/login", data);
    return response;
  },

  async getCurrentUser() {
    const response = await api.get("/auth/current-user");
    return response;
  },

  async refreshToken() {
    const response = await api.post("/auth/refresh-token");
    return response;
  },

  async logout() {
    const response = await api.post("/auth/logout");
    return response;
  },
};

export default authService;
