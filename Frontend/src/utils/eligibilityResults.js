import { eligibilitySchemeId } from "./eligibilityDisplay";

/**
 * Maps the raw GET /api/v1/eligibility/my-schemes response body into the
 * display model used by the Check Eligibility page. Pure function so it can
 * be tested against real API response examples without a DOM.
 *
 * Response shape (per backend eligibility.controller.js):
 *   { eligibleSchemes, incompleteProfileSchemes, ineligibleSchemes, ... }
 * Each scheme entry carries criteriaEvaluation[], profileMatchPercentage,
 * eligibilityStatus, notEvaluated, eligibilitySummary, benefits[], title.
 */
export const mapSchemesForDisplay = (resData) => {
  const allSchemes = [
    ...(resData?.eligibleSchemes || []),
    ...(resData?.semiEligibleSchemes || resData?.incompleteProfileSchemes || []),
    ...(resData?.ineligibleSchemes || []),
    ...(resData?.notEvaluatedSchemes || []),
  ];

  return allSchemes
    .map((s) => {
      const criteria =
        Array.isArray(s?.criteriaEvaluation) && s.criteriaEvaluation.length > 0
          ? s.criteriaEvaluation
          : [
            ...(Array.isArray(s?.matchedCriteria) ? s.matchedCriteria : []),
            ...(Array.isArray(s?.failedCriteria) ? s.failedCriteria : []),
            ...(Array.isArray(s?.unknownCriteria) ? s.unknownCriteria : []),
          ];

      const matched = criteria.filter((c) => c?.status === "MATCHED");
      const failed = criteria.filter((c) => c?.status === "FAILED");
      const missing = Array.isArray(s?.unknownCriteria)
        ? s.unknownCriteria
        : criteria.filter((c) => c?.status === "UNKNOWN");
      const notEvaluated = s?.notEvaluated === true || criteria.length === 0;

      return {
        id: eligibilitySchemeId(s),
        title: s?.title,
        notEvaluated,
        // Never default to 100 — a missing percentage surfaces as null and the
        // UI renders "Unable to Calculate".
        match:
          !notEvaluated && typeof s?.profileMatchPercentage === "number"
            ? s.profileMatchPercentage
            : null,
        status: s?.eligibilityStatus || "Status not provided",
        matchedCriteria: matched,
        failedCriteria: failed,
        missingCriteria: missing,
        benefit: s?.benefits?.[0] || s?.benefit || "Benefits shown on official portal",
        reason: s?.eligibilitySummary || s?.description || "",
      };
    })
    .filter((scheme) => scheme.id);
};
