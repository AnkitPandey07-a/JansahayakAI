import { Router } from "express";

import {
    createSchemeController,
    getSchemesController,
    getAdminSchemesController,
    getAdminSchemeByIdController,
    searchSchemesController,
    getSchemeByIdController,
    updateSchemeController,
    deleteSchemeController,
    retryVectorCleanupController,
    reviewSchemeController,
    approvalSchemeController
} from "./scheme.controller.js";


import validate from "../../middlewares/validate.middleware.js";
import {
    createSchemeSchema,
    updateSchemeSchema,
    searchSchemesQuerySchema,
    schemeListQuerySchema,
    reviewSchemeSchema,
    approvalSchemeSchema,
} from "./scheme.validator.js";
import { verifyJWT } from "../../middlewares/auth.middleware.js";
import authorize from "../../middlewares/authorize.middleware.js";
import { ROLES } from "../../constants/roles.js";

const router = Router();

router.get(
    "/",
    validate(schemeListQuerySchema, "query"),
    getSchemesController
);

router.get(
    "/admin/all",
    verifyJWT,
    authorize(ROLES.ADMIN),
    validate(schemeListQuerySchema, "query"),
    getAdminSchemesController
);

router.get(
    "/admin/:id",
    verifyJWT,
    authorize(ROLES.ADMIN),
    getAdminSchemeByIdController
);

router.get(
    "/search",
    validate(searchSchemesQuerySchema, "query"),
    searchSchemesController
);

router.get(
    "/:id",
    getSchemeByIdController
);

router.patch(
    "/:id",
    verifyJWT,
    authorize(ROLES.ADMIN),
    validate(updateSchemeSchema),
    updateSchemeController
);

router.patch(
    "/:id/review",
    verifyJWT,
    authorize(ROLES.ADMIN),
    validate(reviewSchemeSchema),
    reviewSchemeController
);

router.patch(
    "/:id/approval",
    verifyJWT,
    authorize(ROLES.ADMIN),
    validate(approvalSchemeSchema),
    approvalSchemeController
);

router.post(
    "/",
    verifyJWT,
    authorize(ROLES.ADMIN),
    validate(createSchemeSchema),
    createSchemeController
);

router.delete(
    "/:id",
    verifyJWT,
    authorize(ROLES.ADMIN),
    deleteSchemeController
);

router.post(
    "/:id/retry-vector-cleanup",
    verifyJWT,
    authorize(ROLES.ADMIN),
    retryVectorCleanupController
);

export default router;