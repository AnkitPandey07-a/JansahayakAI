import { Router } from "express";
import {
  createGrievanceController,
  getMyGrievancesController,
  getGrievanceByIdController,
  getAllGrievancesAdminController,
  updateGrievanceAdminController,
} from "./grievance.controller.js";
import { verifyJWT } from "../../middlewares/auth.middleware.js";
import authorize from "../../middlewares/authorize.middleware.js";
import validate from "../../middlewares/validate.middleware.js";
import { ROLES } from "../../constants/roles.js";
import {
  createGrievanceSchema,
  updateGrievanceStatusSchema,
  grievanceFilterSchema,
} from "./grievance.validator.js";

const router = Router();

// Citizen routes
router.post(
  "/",
  verifyJWT,
  validate(createGrievanceSchema),
  createGrievanceController
);

router.get(
  "/my",
  verifyJWT,
  getMyGrievancesController
);

router.get(
  "/:id",
  verifyJWT,
  getGrievanceByIdController
);

// Admin routes
router.get(
  "/admin/all",
  verifyJWT,
  authorize(ROLES.ADMIN),
  validate(grievanceFilterSchema, "query"),
  getAllGrievancesAdminController
);

router.patch(
  "/admin/:id",
  verifyJWT,
  authorize(ROLES.ADMIN),
  validate(updateGrievanceStatusSchema),
  updateGrievanceAdminController
);

export default router;
