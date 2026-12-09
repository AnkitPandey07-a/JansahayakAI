import { asyncHandler } from "../../utils/asyncHandler.js";
import { ApiResponse } from "../../utils/ApiResponse.js";
import { ApiError } from "../../utils/ApiError.js";
import Scheme from "../scheme/scheme.model.js";
import { searchSchemeKnowledge } from "../ai/rag.service.js";
import { withPublicSchemeVisibility } from "../scheme/scheme.visibility.js";
import {
    recalculateCitizenEligibility,
    ensureCurrentCitizenEligibilityReports,
    getCitizenEligibilityReport,
    evaluateRecommendationMatch,
} from "./matching.service.js";

// ─── Helpers ──────────────────────────────────────────────────────────────────

const getReportStatusLabel = (status) => {
    switch (status) {
        case "eligible": return "Eligible";
        case "semi_eligible": return "Semi-Eligible";
        case "not_eligible": return "Not Eligible";
        case "not_evaluated": return "Not Evaluated";
        default: return "Unable to Determine";
    }
};

const criterionExplanation = (criterion) =>
    criterion?.explanation ||
    (criterion?.fieldName ? `${String(criterion.fieldName)} criterion` : "Eligibility criterion");

/**
 * Builds reasons: explicit failed-criterion explanations first, then missing
 * profile information, then pending documents. MATCHED criteria never appear
 * as reasons.
 */
const buildReasons = (failedCriteria, unknownCriteria, pendingDocuments) => [
    ...failedCriteria.map(criterionExplanation),
    ...unknownCriteria.map(criterion => `Missing information: ${criterionExplanation(criterion)}`),
    ...pendingDocuments.map((document) =>
        `Required document pending: ${document.documentType || "document"}`),
];

/**
 * Builds the structured eligibility response required by §5.
 * Separates matched, failed, and unknown criteria into named arrays.
 * Recalculates profileMatchPercentage from criteriaEvaluation so stale
 * DB values never surface to the caller.
 */
const buildEligibilityResponse = (reportData) => {
    const criteriaEvaluation = reportData.criteriaEvaluation?.length
        ? reportData.criteriaEvaluation
        : [
            ...(reportData.eligibleCriteria || []),
            ...(reportData.ineligibleCriteria || []),
            ...(reportData.missingInformation || []),
        ];

    const matchedCriteria = criteriaEvaluation.filter((c) => c.status === "MATCHED");
    const failedCriteria = criteriaEvaluation.filter((c) => c.status === "FAILED");
    const unknownCriteria = criteriaEvaluation.filter((c) => c.status === "UNKNOWN");
    const totalApplicable = criteriaEvaluation.length;

    // Example D: no applicable criteria → Not Evaluated, never 0% or 100%.
    const notEvaluated = totalApplicable === 0;

    // Recalculate from live criteria — never trust the stale DB percentage directly
    // Examples A–C: matched / total * 100 (FAIL and UNKNOWN never count).
    const profileMatchPercentage = totalApplicable > 0
        ? Math.round((matchedCriteria.length / totalApplicable) * 100)
        : 0;

    // C: Eligibility status. Zero-criteria schemes were never evaluated,
    // so "Not Eligible" would be misleading — report "Not Evaluated".
    const eligibilityStatus = notEvaluated
        ? "Not Evaluated"
        : getReportStatusLabel(reportData.finalStatus);

    return {
        schemeId: String(reportData.scheme?._id || reportData.scheme || ""),
        schemeName: reportData.schemeTitle || "",
        // Three distinct calculations — never mix them
        profileMatchPercentage,                     // how many applicable criteria match
        eligibilityPercentage: profileMatchPercentage, // alias kept for backward compat
        matchPercentage: profileMatchPercentage, // alias kept for backward compat
        notEvaluated,                              // true when there was nothing to evaluate
        eligibilityStatus,                          // Eligible / Semi-Eligible / Not Eligible / Not Evaluated
        finalStatus: reportData.finalStatus,
        eligible: !notEvaluated && reportData.finalStatus === "eligible",
        // Criterion details
        criteriaEvaluation,
        matchedCriteria,
        failedCriteria,
        unknownCriteria,
        // Human-readable explanations of what blocks eligibility
        reasons: buildReasons(
            failedCriteria,
            unknownCriteria,
            [
                ...(reportData.missingDocuments || []),
                ...(reportData.expiredDocuments || []),
                ...(reportData.unreadableDocuments || []),
            ]
        ),
        // Counts
        totalApplicableCriteria: totalApplicable,
        totalMatchedCriteria: matchedCriteria.length,
        totalFailedCriteria: failedCriteria.length,
        totalUnknownCriteria: unknownCriteria.length,
        // Legacy fields for backward compatibility
        missingFields: unknownCriteria.map((c) => c.fieldName),
        missingInformation: reportData.missingInformation || unknownCriteria,
        availableDocuments: reportData.availableDocuments || [],
        missingDocuments: reportData.missingDocuments || [],
        expiredDocuments: reportData.expiredDocuments || [],
        calculationBreakdown: reportData.calculationBreakdown || {},
        officialSources: reportData.officialSources || [],
        aiExplanation: reportData.aiExplanation || "",
        evaluationTimestamp: reportData.updatedAt || new Date(),
    };
};

// ─── Controllers ──────────────────────────────────────────────────────────────

/**
 * GET /api/v1/eligibility/:schemeId
 * Returns the latest eligibility report, recalculating if stale.
 */
export const checkEligibilityController = asyncHandler(async (req, res) => {
    const { schemeId } = req.params;

    if (!schemeId) throw new ApiError(400, "Scheme ID is required");
    if (!/^[a-f\d]{24}$/i.test(schemeId)) throw new ApiError(400, "Invalid scheme ID");

    await ensureCurrentCitizenEligibilityReports(req.user._id, { schemeIds: [schemeId] });
    const report = await getCitizenEligibilityReport(req.user._id, schemeId);
    if (!report) throw new ApiError(404, "Eligibility report not found");

    const reportData = typeof report.toObject === "function" ? report.toObject() : report;
    return res.status(200).json(
        new ApiResponse(200, buildEligibilityResponse(reportData),
            "Eligibility report fetched successfully")
    );
});

/**
 * POST /api/v1/eligibility/:schemeId/check
 * "Check Full Eligibility" button endpoint.
 * Always forces a fresh recalculation using the latest citizen profile and
 * scheme criteria — never serves cached results.
 */
export const checkFullEligibilityController = asyncHandler(async (req, res) => {
    const { schemeId } = req.params;

    if (!schemeId) throw new ApiError(400, "Scheme ID is required");
    if (!/^[a-f\d]{24}$/i.test(schemeId)) throw new ApiError(400, "Invalid scheme ID");

    // Force-recalculate from the DB regardless of cached state
    const freshReports = await recalculateCitizenEligibility(req.user._id, {
        schemeIds: [schemeId],
    });

    if (!freshReports.length) {
        throw new ApiError(404, "Scheme not found or not currently active");
    }

    const report = await getCitizenEligibilityReport(req.user._id, schemeId);
    if (!report) throw new ApiError(404, "Eligibility report not found after recalculation");

    const reportData = typeof report.toObject === "function" ? report.toObject() : report;
    return res.status(200).json(
        new ApiResponse(200, buildEligibilityResponse(reportData),
            "Full eligibility check completed")
    );
});

/**
 * GET /api/v1/eligibility/my-schemes
 * Returns all evaluated scheme reports for the authenticated citizen.
 * Separates profile readiness (A), profile match (B), and eligibility status (C).
 */
export const getMyEligibleSchemes = asyncHandler(async (req, res) => {
    const reports = await ensureCurrentCitizenEligibilityReports(req.user._id);
    const schemeIds = reports.map((report) => report.scheme?._id || report.scheme);
    const schemes = schemeIds.length
        ? await Scheme.find({
            _id: { $in: schemeIds },
            isDeleted: { $ne: true },
            status: "Active",
            isActive: true,
            approvalStatus: "approved",
        })
            .select("_id title category ministry description benefits requiredDocuments applicationLink")
            .lean()
        : [];

    const schemesById = new Map(schemes.map((scheme) => [String(scheme._id), scheme]));

    const results = reports.flatMap((report) => {
        const reportData = typeof report.toObject === "function" ? report.toObject() : report;
        const schemeId = String(report.scheme?._id || report.scheme);
        const scheme = schemesById.get(schemeId);
        if (!scheme) return [];

        const title = scheme.title || report.schemeTitle;

        // Rebuild criteriaEvaluation from stored sub-arrays when top-level is empty
        const criteriaEvaluation = reportData.criteriaEvaluation?.length
            ? reportData.criteriaEvaluation
            : [
                ...(reportData.eligibleCriteria || []),
                ...(reportData.ineligibleCriteria || []),
                ...(reportData.missingInformation || []),
            ];

        // B: Profile Match Percentage — recalculated from criteria, never from stale DB value
        const totalApplicable = criteriaEvaluation.length;
        const matchedCount = criteriaEvaluation.filter((c) => c.status === "MATCHED").length;
        // Example D: zero applicable criteria → Not Evaluated, never 0%/100%
        const notEvaluated = totalApplicable === 0;
        const profileMatchPercentage = totalApplicable > 0
            ? Math.round((matchedCount / totalApplicable) * 100)
            : 0;

        // Recommendation eligibility (≥2 distinct matches, 0 failures)
        const recommendationMatch = evaluateRecommendationMatch(criteriaEvaluation);

        const eligibilityStatus = notEvaluated
            ? "Not Evaluated"
            : getReportStatusLabel(report.finalStatus);

        const schemeMatched = criteriaEvaluation.filter((c) => c.status === "MATCHED");
        const schemeFailed = criteriaEvaluation.filter((c) => c.status === "FAILED");
        const schemeUnknown = criteriaEvaluation.filter((c) => c.status === "UNKNOWN");

        return [{
            ...reportData,
            criteriaEvaluation,
            _id: scheme._id || report.scheme,
            scheme: report.scheme,
            schemeId,
            // Names
            title,
            schemeTitle: title,
            schemeName: title,
            // Scheme metadata
            category: scheme.category,
            ministry: scheme.ministry,
            description: scheme.description,
            benefits: scheme.benefits || [],
            requiredDocuments: scheme.requiredDocuments || [],
            applicationLink: scheme.applicationLink,
            // B: Profile Match (recalculated, never stale)
            profileMatchPercentage,
            matchPercentage: profileMatchPercentage,
            eligibilityPercentage: profileMatchPercentage,
            notEvaluated,
            // C: Eligibility Status
            eligibilityStatus,
            finalStatus: report.finalStatus,
            eligible: !notEvaluated && report.finalStatus === "eligible",
            // Criterion detail counts
            totalApplicableCriteria: totalApplicable,
            totalMatchedCriteria: matchedCount,
            totalFailedCriteria: criteriaEvaluation.filter((c) => c.status === "FAILED").length,
            totalUnknownCriteria: criteriaEvaluation.filter((c) => c.status === "UNKNOWN").length,
            // Recommendation fields
            ...recommendationMatch,
            reasons: buildReasons(
                schemeFailed,
                schemeUnknown,
                [
                    ...(reportData.missingDocuments || []),
                    ...(reportData.expiredDocuments || []),
                    ...(reportData.unreadableDocuments || []),
                ]
            ),
            eligibilitySummary: `${recommendationMatch.matchCount} profile criteria matched, `
                + `${recommendationMatch.failedCriteria.length} failed, `
                + `${recommendationMatch.unknownCriteria.length} unknown.`,
            evaluationTimestamp: reportData.updatedAt || new Date(),
        }];
    });

    // Group results — readiness, match, and status stay independent
    const eligibleSchemes = results.filter((r) => r.finalStatus === "eligible");
    const semiEligibleSchemes = results.filter((r) => r.finalStatus === "semi_eligible");
    const profileRequiredSchemes = semiEligibleSchemes.filter((r) => r.totalUnknownCriteria > 0);
    const ineligibleSchemes = results.filter((r) => r.finalStatus === "not_eligible");
    const notEvaluatedSchemes = results.filter((r) => r.finalStatus === "not_evaluated");
    const recommendedSchemes = results.filter((r) => r.recommendationEligible);

    if (recommendedSchemes.length) {
        const matchedFields = [...new Set(recommendedSchemes.flatMap((r) =>
            (r.criteriaEvaluation || [])
                .filter((c) => c.status === "MATCHED")
                .map((c) => c.fieldName)
        ))];
        try {
            const retrieved = await searchSchemeKnowledge(
                `Government scheme eligibility criteria and benefits for profile matches: ${matchedFields.join(", ")}`,
                Math.min(recommendedSchemes.length * 3, 30),
                { schemeIds: recommendedSchemes.map((r) => r.schemeId) }
            );
            const ragScores = new Map();
            for (const result of retrieved) {
                const id = String(result.schemeId);
                ragScores.set(id, Math.max(ragScores.get(id) || 0, result.score || 0));
            }
            recommendedSchemes.sort((a, b) => {
                const pct = (b.profileMatchPercentage || 0) - (a.profileMatchPercentage || 0);
                if (pct !== 0) return pct;
                return (ragScores.get(String(b.schemeId)) || 0) -
                    (ragScores.get(String(a.schemeId)) || 0) ||
                    String(a.title || "").localeCompare(String(b.title || ""));
            });
        } catch (error) {
            console.warn(`[Scheme recommendations] RAG ranking unavailable: ${error.message}`);
            recommendedSchemes.sort((a, b) =>
                (b.profileMatchPercentage || 0) - (a.profileMatchPercentage || 0) ||
                String(a.title || "").localeCompare(String(b.title || ""))
            );
        }
    }

    return res.status(200).json(
        new ApiResponse(200, {
            totalEligible: eligibleSchemes.length,
            totalEligibleSchemes: eligibleSchemes.length,
            totalSchemes: results.length,
            totalEvaluated: results.length,
            totalRecommended: recommendedSchemes.length,
            recommendedCount: recommendedSchemes.length,
            totalProfileRequired: profileRequiredSchemes.length,
            profileRequired: profileRequiredSchemes.length,
            totalRecommendedSchemes: recommendedSchemes.length,
            schemes: recommendedSchemes,
            recommendedSchemes,
            recommendationMessage: recommendedSchemes.length
                ? null
                : "No schemes currently match your profile. Update your profile details to discover relevant government schemes.",
            allSchemes: results,
            profileRequiredSchemes,
            eligibleSchemes,
            semiEligibleSchemes,
            incompleteProfileSchemes: semiEligibleSchemes,
            ineligibleSchemes,
            notEvaluatedSchemes,
        }, "Eligibility reports fetched successfully")
    );
});

/**
 * GET /api/v1/eligibility/:schemeId  (detail — same as checkEligibilityController)
 * Also exported under a second name for the route that is registered as a
 * named detail endpoint.
 */
export const getEligibilityReportController = asyncHandler(async (req, res) => {
    if (!/^[a-f\d]{24}$/i.test(req.params.schemeId)) throw new ApiError(400, "Invalid scheme ID");
    await ensureCurrentCitizenEligibilityReports(req.user._id, { schemeIds: [req.params.schemeId] });
    const report = await getCitizenEligibilityReport(req.user._id, req.params.schemeId);
    if (!report) throw new ApiError(404, "Eligibility report not found");
    const reportData = typeof report.toObject === "function" ? report.toObject() : report;
    return res.status(200).json(
        new ApiResponse(200, buildEligibilityResponse(reportData),
            "Eligibility report fetched successfully")
    );
});

/**
 * POST /api/v1/eligibility/recalculate
 * Triggers a full recalculation for all active schemes for the citizen.
 */
export const recalculateEligibilityController = asyncHandler(async (req, res) => {
    const reports = await recalculateCitizenEligibility(req.user._id);
    return res.status(200).json(
        new ApiResponse(200, reports, "Eligibility recalculation completed")
    );
});
