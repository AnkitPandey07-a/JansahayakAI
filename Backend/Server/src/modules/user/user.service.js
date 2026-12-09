import { User } from "./user.model.js";
import { ApiError } from "../../utils/ApiError.js";

/**
 * Update user profile fields selectively.
 * Uses dot-notation $set so that only the submitted fields are touched —
 * every other existing profile field is preserved.
 */
export const updateUserProfile = async (userId, profileData) => {
    const setFields = {};
    for (const [key, value] of Object.entries(profileData)) {
        setFields[`profile.${key}`] = value;
    }

    const user = await User.findByIdAndUpdate(
        userId,
        { $set: setFields },
        { returnDocument: "after", runValidators: true }
    ).select("-password -refreshToken");

    if (!user) {
        throw new ApiError(404, "User not found");
    }

    return user;
};

/**
 * Fetch user profile (safe – no password/refresh token).
 */
export const getUserProfile = async (userId) => {
    const user = await User.findById(userId).select("-password -refreshToken");

    if (!user) {
        throw new ApiError(404, "User not found");
    }

    return user;
};