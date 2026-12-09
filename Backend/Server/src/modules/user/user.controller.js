import { asyncHandler } from "../../utils/asyncHandler.js";
import { ApiResponse } from "../../utils/ApiResponse.js";
import { updateUserProfile, getUserProfile } from "./user.service.js";

/**
 * A. Profile Readiness — independent of scheme matching.
 *
 * Measures which of the standard eligibility-relevant profile fields the
 * citizen has supplied.  Returns a percentage and a list of incomplete fields.
 *
 * Rules:
 *  - Each field is weighted equally (1 point each).
 *  - A field counts as "complete" only when it has a non-null, non-empty value.
 *  - 100% requires every field to be genuinely filled in.
 *  - This percentage must NEVER be used as a scheme match percentage.
 */
const PROFILE_READINESS_FIELDS = [
    { key: "dateOfBirth", label: "Date of Birth" },
    { key: "gender", label: "Gender" },
    { key: "annualIncome", label: "Annual Family Income" },
    { key: "socialCategory", label: "Social Category" },
    { key: "state", label: "State" },
    { key: "district", label: "District" },
    { key: "occupation", label: "Occupation" },
    { key: "educationLevel", label: "Education Level" },
    { key: "maritalStatus", label: "Marital Status" },
    { key: "hasDisability", label: "Disability Status" },
];

export const calculateProfileReadiness = (profile = {}) => {
    const complete = [];
    const incomplete = [];

    for (const { key, label } of PROFILE_READINESS_FIELDS) {
        const value = profile[key];
        const isFilled =
            value !== null &&
            value !== undefined &&
            String(value).trim() !== "";

        if (isFilled) {
            complete.push(key);
        } else {
            incomplete.push({ key, label });
        }
    }

    const total = PROFILE_READINESS_FIELDS.length;
    const percentage = total > 0 ? Math.round((complete.length / total) * 100) : 0;

    return {
        profileReadinessPercentage: percentage,
        completeFields: complete,
        incompleteFields: incomplete,
        totalFields: total,
        filledFields: complete.length,
    };
};

export const getProfileController = asyncHandler(async (req, res) => {
    const user = await getUserProfile(req.user._id);
    const userPlain = typeof user.toObject === "function" ? user.toObject() : user;

    // A: Profile Readiness (separate from any scheme's match percentage)
    const profileReadiness = calculateProfileReadiness(userPlain.profile || {});

    return res.status(200).json(
        new ApiResponse(200, {
            ...userPlain,
            profileReadiness,
        }, "Profile fetched successfully")
    );
});

export const updateProfileController = asyncHandler(async (req, res) => {
    const user = await updateUserProfile(req.user._id, req.body);

    const {
        invalidateCitizenEligibilityReports,
        recalculateCitizenEligibility,
    } = await import("../eligibility/matching.service.js");

    // Always recalculate after a profile change so the next eligibility
    // request never serves stale cached results.
    try {
        await recalculateCitizenEligibility(req.user._id);
    } catch {
        await invalidateCitizenEligibilityReports(req.user._id);
        console.warn("[Eligibility recalculation] Profile update reports invalidated for retry.");
    }

    const userPlain = typeof user.toObject === "function" ? user.toObject() : user;
    const profileReadiness = calculateProfileReadiness(userPlain.profile || {});

    return res.status(200).json(
        new ApiResponse(200, {
            ...userPlain,
            profileReadiness,
        }, "Profile updated successfully")
    );
});
