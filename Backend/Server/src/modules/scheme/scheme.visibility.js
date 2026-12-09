export const withPublicSchemeVisibility = (schemeQuery = {}) => ({
  ...schemeQuery,
  isDeleted: { $ne: true },
  status: "Active",
  isActive: true,
  approvalStatus: "approved",
});
