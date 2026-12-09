import jwt from "jsonwebtoken";
import { User } from "../user/user.model.js";
import generateAccessAndRefreshTokens from "../../utils/generateTokens.js";
import { ApiError } from "../../utils/ApiError.js";
import { ApiResponse } from "../../utils/ApiResponse.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { registerService, loginService } from "./auth.service.js";

const registerUser = asyncHandler(async (req, res) => {
    const result = await registerService(req.body);
    const options = {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
    };

    return res
        .status(201)
        .cookie("refreshToken", result.refreshToken, options)
        .json(
            new ApiResponse(
                201,
                {
                    user: result.user,
                    accessToken: result.accessToken,
                },
                "User registered successfully"
            )
        );
});

const loginUser = asyncHandler(async (req, res) => {
    const result = await loginService(req.body);
    const options = {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
    };

    return res
        .status(200)
        .cookie("refreshToken", result.refreshToken, options)
        .json(
            new ApiResponse(
                200,
                {
                    user: result.user,
                    accessToken: result.accessToken,
                },
                "User logged in successfully"
            )
        );
});

const getCurrentUser = asyncHandler(async (req, res) => {
    return res.status(200).json(
        new ApiResponse(
            200,
            req.user,
            "Current user fetched successfully"
        )
    );
});

const refreshAccessToken = asyncHandler(async (req, res) => {
    const incomingRefreshToken =
        req.cookies?.refreshToken || req.body?.refreshToken;

    if (!incomingRefreshToken) {
        throw new ApiError(401, "Unauthorized request: Refresh token is required");
    }

    let decodedToken;
    try {
        decodedToken = jwt.verify(
            incomingRefreshToken,
            process.env.REFRESH_TOKEN_SECRET
        );
    } catch (error) {
        throw new ApiError(401, "Invalid or expired refresh token");
    }

    const user = await User.findById(decodedToken?._id).select("+refreshToken");

    if (!user) {
        throw new ApiError(401, "Invalid or expired refresh token");
    }

    if (incomingRefreshToken !== user.refreshToken) {
        throw new ApiError(401, "Invalid or expired refresh token");
    }

    const options = {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
    };

    const { accessToken, refreshToken: newRefreshToken } =
        await generateAccessAndRefreshTokens(user._id);

    return res
        .status(200)
        .cookie("refreshToken", newRefreshToken, options)
        .json(
            new ApiResponse(
                200,
                {
                    accessToken,
                },
                "Access token refreshed successfully"
            )
        );
});

const refreshToken = refreshAccessToken;

const logoutUser = asyncHandler(async (req, res) => {
    await User.findByIdAndUpdate(req.user._id, { $set: { refreshToken: null } });

    return res
        .status(200)
        .clearCookie("refreshToken", {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "strict",
        })
        .json(new ApiResponse(200, null, "User logged out successfully"));
});

export {
    registerUser,
    loginUser,
    getCurrentUser,
    refreshAccessToken,
    refreshToken,
    logoutUser,
};
