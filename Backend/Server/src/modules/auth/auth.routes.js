import { Router } from "express";
import {
    registerUser,
    loginUser,
    getCurrentUser,
    refreshAccessToken,
    logoutUser,
} from "./auth.controller.js";

import { verifyJWT } from "../../middlewares/auth.middleware.js";
import validate from "../../middlewares/validate.middleware.js";
import { registerSchema, loginSchema } from "./auth.validator.js";

const router = Router();

router.post("/register", validate(registerSchema), registerUser);
router.post("/login", validate(loginSchema), loginUser);
router.post("/refresh-token", refreshAccessToken);
router.post("/refresh", refreshAccessToken);
router.post("/logout", verifyJWT, logoutUser);

router.route("/current-user").get(
    verifyJWT,
    getCurrentUser
);

export default router;
