import { Router } from "express";
import { verifyJWT } from "../../middlewares/auth.middleware.js";
import {
    checkEligibilityController,
    checkFullEligibilityController,
    getMyEligibleSchemes,
    recalculateEligibilityController,
} from "./eligibility.controller.js";

const router = Router();

// GET  /api/v1/eligibility/my-schemes    — all evaluated schemes for the citizen
router.get("/my-schemes", verifyJWT, getMyEligibleSchemes);

// POST /api/v1/eligibility/recalculate   — force-recalculate all scheme reports
router.post("/recalculate", verifyJWT, recalculateEligibilityController);

// POST /api/v1/eligibility/:schemeId/check
// "Check Full Eligibility" button — always force-recalculates from latest profile
router.post("/:schemeId/check", verifyJWT, checkFullEligibilityController);

// GET  /api/v1/eligibility/:schemeId     — scheme-specific eligibility report
router.get("/:schemeId", verifyJWT, checkEligibilityController);

export default router;
