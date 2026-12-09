import { Grievance } from "./grievance.model.js";
import { ApiError } from "../../utils/ApiError.js";
import { ROLES } from "../../constants/roles.js";
import mongoose from "mongoose";
import Scheme from "../scheme/scheme.model.js";

const assertValidId = (id) => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(400, "Invalid grievance ID");
  }
};

export const createGrievanceService = async (userId, data) => {
  if (data.schemeId && !(await Scheme.exists({ _id: data.schemeId, isDeleted: false }))) {
    throw new ApiError(404, "Scheme not found.");
  }
  const grievance = await Grievance.create({
    userId,
    schemeId: data.schemeId || null,
    title: data.title,
    description: data.description,
    category: data.category,
    status: "pending",
  });

  return grievance;
};

export const getMyGrievancesService = async (userId) => {
  return await Grievance.find({ userId })
    .populate("schemeId", "title slug category")
    .sort({ createdAt: -1 });
};

export const getGrievanceByIdService = async (grievanceId, user) => {
  assertValidId(grievanceId);
  const grievance = await Grievance.findById(grievanceId)
    .populate("userId", "fullName email phone")
    .populate("schemeId", "title slug category");

  if (!grievance) {
    throw new ApiError(404, "Grievance not found.");
  }

  // Authorization check: Citizen can only access their own grievance
  if (user.role !== ROLES.ADMIN && String(grievance.userId._id || grievance.userId) !== String(user._id)) {
    throw new ApiError(403, "Access denied. You are not authorized to view this grievance.");
  }

  return grievance;
};

export const getAllGrievancesAdminService = async (filters = {}) => {
  const query = {};
  if (filters.status) {
    query.status = filters.status;
  }
  if (filters.category) {
    query.category = filters.category;
  }

  return await Grievance.find(query)
    .populate("userId", "fullName email phone")
    .populate("schemeId", "title slug category")
    .sort({ createdAt: -1 });
};

export const updateGrievanceAdminService = async (grievanceId, adminId, { status, adminResponse }) => {
  assertValidId(grievanceId);
  const grievance = await Grievance.findById(grievanceId);
  if (!grievance) {
    throw new ApiError(404, "Grievance not found.");
  }

  grievance.status = status;
  if (adminResponse !== undefined) {
    grievance.adminResponse = adminResponse || null;
  }

  if (status === "resolved" || status === "rejected") {
    grievance.resolvedBy = adminId;
    grievance.resolvedAt = new Date();
  } else {
    grievance.resolvedBy = null;
    grievance.resolvedAt = null;
  }

  await grievance.save();
  return grievance;
};
