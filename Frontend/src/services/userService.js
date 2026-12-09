import api from "./api";

export const userService = {
  async getProfile() {
    const response = await api.get("/user/profile");
    return response;
  },

  async updateProfile(profileData) {
    const response = await api.put("/user/profile", profileData);
    return response;
  },
};

export default userService;
