/**
 * auth.service.js
 * Business-logic layer for authentication.
 * The controller delegates to these functions so it stays thin.
 */
import { User } from "../user/user.model.js";
import generateAccessAndRefreshTokens from "../../utils/generateTokens.js";
import { ApiError } from "../../utils/ApiError.js";

/**
 * Register a new citizen user.
 * Returns { user, accessToken, refreshToken }
 */
export const registerService = async ({ fullName, email, phone, password }) => {
    if (!fullName || !email || !password) {
        throw new ApiError(400, "Full name, email and password are required");
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
        throw new ApiError(409, "User with this email already exists");
    }

    const user = await User.create({ fullName, email, phone, password });

    const { accessToken, refreshToken } = await generateAccessAndRefreshTokens(user._id);

    const safeUser = await User.findById(user._id).select("-password -refreshToken");

    if (!safeUser) {
        throw new ApiError(500, "User registration failed");
    }

    return { user: safeUser, accessToken, refreshToken };
};

/**
 * Authenticate user with email + password.
 * Returns { user, accessToken, refreshToken }
 */
export const loginService = async ({ email, password }) => {
    if (!email || !password) {
        throw new ApiError(400, "Email and password are required");
    }

    const user = await User.findOne({ email }).select("+password");
    if (!user) {
        throw new ApiError(401, "Invalid email or password");
    }

    const isPasswordValid = await user.isPasswordCorrect(password);
    if (!isPasswordValid) {
        throw new ApiError(401, "Invalid email or password");
    }

    const { accessToken, refreshToken } = await generateAccessAndRefreshTokens(user._id);

    user.lastLogin = new Date();
    await user.save({ validateBeforeSave: false });

    const safeUser = await User.findById(user._id).select("-password -refreshToken");
    if (!safeUser) {
        throw new ApiError(401, "Invalid email or password");
    }

    return { user: safeUser, accessToken, refreshToken };
};
