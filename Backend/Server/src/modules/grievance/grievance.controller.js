import { asyncHandler } from "../../utils/asyncHandler.js";
import { ApiResponse } from "../../utils/ApiResponse.js";
import {
  createGrievanceService,
  getMyGrievancesService,
  getGrievanceByIdService,
  getAllGrievancesAdminService,
  updateGrievanceAdminService,
} from "./grievance.service.js";

export const createGrievanceController = asyncHandler(async (req, res) => {
  const grievance = await createGrievanceService(req.user._id, req.body);

  return res.status(201).json(
    new ApiResponse(
      201,
      grievance,
      "Grievance submitted successfully"
    )
  );
});

export const getMyGrievancesController = asyncHandler(async (req, res) => {
  const grievances = await getMyGrievancesService(req.user._id);

  return res.status(200).json(
    new ApiResponse(
      200,
      grievances,
      "Citizen grievances fetched successfully"
    )
  );
});

export const getGrievanceByIdController = asyncHandler(async (req, res) => {
  const grievance = await getGrievanceByIdService(req.params.id, req.user);

  return res.status(200).json(
    new ApiResponse(
      200,
      grievance,
      "Grievance details fetched successfully"
    )
  );
});

export const getAllGrievancesAdminController = asyncHandler(async (req, res) => {
  const { status, category } = req.validatedQuery;
  const grievances = await getAllGrievancesAdminService({ status, category });

  return res.status(200).json(
    new ApiResponse(
      200,
      grievances,
      "All grievances fetched for admin successfully"
    )
  );
});

export const updateGrievanceAdminController = asyncHandler(async (req, res) => {
  const grievance = await updateGrievanceAdminService(
    req.params.id,
    req.user._id,
    req.body
  );

  return res.status(200).json(
    new ApiResponse(
      200,
      grievance,
      "Grievance status updated successfully"
    )
  );
});
