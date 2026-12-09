import { Router } from "express";

import { verifyJWT } from "../../middlewares/auth.middleware.js";
import authorize from "../../middlewares/authorize.middleware.js";
import validate from "../../middlewares/validate.middleware.js";
import { ROLES } from "../../constants/roles.js";

import { getProfileController, updateProfileController } from "./user.controller.js";
import { updateProfileSchema } from "./user.validator.js";
import { uploadPDF } from "../../middlewares/upload.middleware.js";
import {
    uploadCitizenDocumentController,
    listCitizenDocumentsController,
    getCitizenDocumentController,
    deleteCitizenDocumentController,
    correctExtractedFactsController,
} from "./citizenDocument.controller.js";
import {
    citizenDocumentUploadSchema,
    correctExtractedFactsSchema,
} from "./citizenDocument.validator.js";

const router = Router();

// GET  /api/v1/user/profile  — fetch the authenticated user's full profile
router.get(
    "/profile",
    verifyJWT,
    getProfileController
);

// PUT  /api/v1/user/profile  — update one or more profile fields (non-destructive)
router.put(
    "/profile",
    verifyJWT,
    validate(updateProfileSchema),
    updateProfileController
);

router.get("/documents", verifyJWT, listCitizenDocumentsController);

router.post(
    "/documents/upload",
    verifyJWT,
    uploadPDF.single("document"),
    validate(citizenDocumentUploadSchema),
    uploadCitizenDocumentController
);

router.get("/documents/:id", verifyJWT, getCitizenDocumentController);

router.delete("/documents/:id", verifyJWT, deleteCitizenDocumentController);

router.patch(
    "/extracted-facts",
    verifyJWT,
    validate(correctExtractedFactsSchema),
    correctExtractedFactsController
);

// Admin-only test route
router.get(
    "/admin-test",
    verifyJWT,
    authorize(ROLES.ADMIN),
    (req, res) => {
        res.status(200).json({
            success: true,
            message: "Welcome Admin",
            user: req.user
        });
    }
);

export default router;