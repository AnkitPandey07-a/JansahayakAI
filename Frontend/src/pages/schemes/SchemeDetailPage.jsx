import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Building2,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  CircleAlert,
  ExternalLink,
  FileCheck2,
  FileText,
  Globe2,
  IndianRupee,
  LoaderCircle,
  MapPin,
  Phone,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";

import schemeService from "../../services/schemeService";
import eligibilityService from "../../services/eligibilityService";
import {
  eligibilityItemKey,
  eligibilityItemText,
  eligibilityStatusVariant,
  isEligibilityTextOnlyDocument,
  uniqueEligibilityItems,
} from "../../utils/eligibilityDisplay";

// Converts a structured eligibility object into human-readable strings.
// Only emits lines for fields that are actually configured.
function formatEligibilityCriteria(eligibility) {
  if (!eligibility || typeof eligibility !== "object") return [];
  const lines = [];

  const { minAge, maxAge, minIncome, maxIncome, gender, socialCategories, states, occupations, disabilityRequired, maritalStatus } = eligibility;

  // Age
  const hasMin = minAge !== null && minAge !== undefined;
  const hasMax = maxAge !== null && maxAge !== undefined;
  if (hasMin && hasMax) lines.push(`Age: ${minAge}–${maxAge} years`);
  else if (hasMin) lines.push(`Minimum age: ${minAge} years`);
  else if (hasMax) lines.push(`Maximum age: ${maxAge} years`);

  // Income
  const hasMinInc = minIncome !== null && minIncome !== undefined;
  const hasMaxInc = maxIncome !== null && maxIncome !== undefined;
  if (hasMinInc && hasMaxInc) {
    lines.push(`Annual income: ₹${minIncome.toLocaleString("en-IN")} – ₹${maxIncome.toLocaleString("en-IN")}`);
  } else if (hasMaxInc) {
    lines.push(`Annual family income: Up to ₹${maxIncome.toLocaleString("en-IN")}`);
  } else if (hasMinInc) {
    lines.push(`Minimum annual income: ₹${minIncome.toLocaleString("en-IN")}`);
  }

  // Gender
  if (gender && gender !== "Any") lines.push(`Gender: ${gender}`);

  // Social categories
  if (Array.isArray(socialCategories) && socialCategories.length > 0 && !socialCategories.includes("Any")) {
    lines.push(`Category: ${socialCategories.join("/")}`);
  }

  // States
  if (Array.isArray(states) && states.length > 0 && !states.includes("Any")) {
    const stateList = states.filter((s) => s.toLowerCase() !== "all india");
    if (stateList.length > 0) lines.push(`State: ${stateList.join(", ")}`);
  }

  // Occupations
  if (Array.isArray(occupations) && occupations.length > 0 && !occupations.includes("Any")) {
    lines.push(`Occupation: ${occupations.join(", ")}`);
  }

  // Disability
  if (disabilityRequired === true) lines.push("Applicant must have a disability");

  // Marital status
  if (maritalStatus && maritalStatus !== "Any") lines.push(`Marital status: ${maritalStatus}`);

  return lines;
}

const SAVED_SCHEMES_KEY = "jansahayak-saved-schemes";

function getSavedSchemeIds() {
  try {
    const savedValue = localStorage.getItem(SAVED_SCHEMES_KEY);

    if (!savedValue) {
      return [];
    }

    const parsedValue = JSON.parse(savedValue);

    return Array.isArray(parsedValue) ? parsedValue : [];
  } catch (error) {
    console.error("Unable to read saved schemes:", error);
    return [];
  }
}

function SchemeDetailPage() {
  const { schemeId } = useParams();

  const [isSaved, setIsSaved] = useState(() =>
    getSavedSchemeIds().includes(schemeId),
  );

  const [scheme, setScheme] = useState(null);
  const [loadingScheme, setLoadingScheme] = useState(true);
  const [schemeError, setSchemeError] = useState(null);
  const [schemeErrorStatus, setSchemeErrorStatus] = useState(null);
  const [eligibilityResult, setEligibilityResult] = useState(null);
  const [isCheckingEligibility, setIsCheckingEligibility] = useState(false);
  const [eligibilityError, setEligibilityError] = useState(null);

  useEffect(() => {
    let isMounted = true;
    setLoadingScheme(true);
    setSchemeError(null);
    setSchemeErrorStatus(null);
    setEligibilityResult(null);
    setEligibilityError(null);
    const loadSchemeDetail = async () => {
      try {
        const schemeRes = await schemeService.getSchemeById(schemeId);
        const data = schemeRes?.data || schemeRes;
        if (isMounted && data) {
          setScheme({
            ...data,
            id: data._id || data.id || schemeId,
            department: data.ministry || data.department,
            documents: data.requiredDocuments || data.documents || [],
            applicationSteps: data.applicationProcess || data.applicationSteps || [],
            officialWebsite: data.applicationLink || data.officialWebsite,
          });
        }
      } catch (err) {
        if (isMounted) {
          setSchemeError(err?.message || "Failed to load scheme.");
          setSchemeErrorStatus(err?.status || null);
        }
      } finally {
        if (isMounted) setLoadingScheme(false);
      }
    };

    loadSchemeDetail();
    return () => { isMounted = false; };
  }, [schemeId]);

  useEffect(() => {
    setIsSaved(
      getSavedSchemeIds().includes(schemeId),
    );

  }, [schemeId]);

  const handleCheckEligibility = async () => {
    setIsCheckingEligibility(true);
    setEligibilityResult(null);
    setEligibilityError(null);

    try {
      const response = await eligibilityService.checkFullEligibility(schemeId);
      const result = response?.data || response;
      if (!result || typeof result !== "object") {
        throw new Error("Eligibility response was not valid.");
      }
      if (typeof result.profileMatchPercentage !== "number") {
        throw new Error("Eligibility response did not include a valid match percentage.");
      }
      setEligibilityResult(result);
    } catch (error) {
      console.warn("Could not check scheme eligibility:", error?.message);
      setEligibilityError(
        error?.response?.data?.message ||
        error?.message ||
        "Unable to check eligibility. Please try again."
      );
    } finally {
      setIsCheckingEligibility(false);
    }
  };

  if (loadingScheme) {
    return (
      <div className="mx-auto max-w-4xl">
        <section className="rounded-3xl border border-slate-200 bg-white px-6 py-16 text-center shadow-sm">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-blue-700 border-t-transparent" />
          <p className="mt-4 text-sm text-slate-500">Loading scheme details...</p>
        </section>
      </div>
    );
  }

  if (schemeError || !scheme) {
    return (
      <div className="mx-auto max-w-4xl">
        <section className="rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center shadow-sm">
          <CircleAlert className="mx-auto h-14 w-14 text-slate-300" />

          <h1 className="mt-5 text-2xl font-bold text-slate-900">
            {schemeErrorStatus === 404
              ? "Scheme unavailable"
              : schemeError ? "Failed to load scheme" : "Scheme not found"}
          </h1>

          <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-slate-500">
            {schemeErrorStatus === 404
              ? "This scheme is not published or is no longer available to citizens."
              : schemeError || "The selected government scheme is unavailable or its details have not been added yet."}
          </p>

          <Link
            to="/schemes"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-3 text-sm font-bold text-white transition hover:bg-blue-800"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Schemes
          </Link>
        </section>
      </div>
    );
  }

  const eligibilityCriteria = (() => {
    // Prefer pre-formatted string array if present
    if (Array.isArray(scheme.eligibilityCriteria) && scheme.eligibilityCriteria.length > 0) {
      return scheme.eligibilityCriteria;
    }
    // Derive from structured eligibility object
    const formatted = formatEligibilityCriteria(scheme.eligibility);
    if (formatted.length > 0) return formatted;
    return ["Complete your profile to view detailed eligibility criteria."];
  })();

  const benefits =
    scheme.benefits?.length > 0
      ? scheme.benefits
      : scheme.benefit
        ? [scheme.benefit]
        : ["Scheme benefits are available on the official portal."];

  const documents =
    scheme.documents?.length > 0
      ? scheme.documents
      : scheme.requiredDocuments?.length > 0
        ? scheme.requiredDocuments
        : [
          "Document requirements should be verified from the official portal.",
        ];

  const applicationSteps =
    scheme.applicationSteps?.length > 0
      ? scheme.applicationSteps
      : [
        "Open the official scheme portal.",
        "Review the latest eligibility guidelines.",
        "Prepare and upload the required documents.",
        "Submit the application and save the reference number.",
      ];

  const importantDates =
    scheme.importantDates?.length > 0
      ? scheme.importantDates
      : [
        {
          label: "Application Deadline",
          value:
            scheme.deadline ||
            "Check official portal",
        },
      ];

  const notEvaluated = eligibilityResult?.notEvaluated === true;
  const rawMatchPercentage =
    eligibilityResult?.profileMatchPercentage ??
    eligibilityResult?.matchPercentage ??
    eligibilityResult?.eligibilityPercentage ??
    null;
  const matchPercentage =
    !notEvaluated &&
      typeof rawMatchPercentage === "number" &&
      Number.isFinite(rawMatchPercentage) &&
      rawMatchPercentage >= 0 &&
      rawMatchPercentage <= 100
      ? rawMatchPercentage
      : null;
  const eligibilityStatus =
    eligibilityResult?.status ||
    eligibilityResult?.finalStatus ||
    eligibilityResult?.eligibilityStatus ||
    null;
  const matchedCriteria = Array.isArray(eligibilityResult?.matchedCriteria)
    ? eligibilityResult.matchedCriteria
    : eligibilityResult?.eligibleCriteria || [];
  const failedCriteria = Array.isArray(eligibilityResult?.failedCriteria)
    ? eligibilityResult.failedCriteria
    : eligibilityResult?.ineligibleCriteria || [];
  const missingInformation = Array.isArray(eligibilityResult?.missingInformation)
    ? [...eligibilityResult.missingInformation]
    : [];
  const rawMissingDocuments = Array.isArray(eligibilityResult?.missingDocuments)
    ? eligibilityResult.missingDocuments
    : [];
  const misplacedMissingCriteria = rawMissingDocuments.filter(isEligibilityTextOnlyDocument);
  const missingDocuments = rawMissingDocuments.filter((item) => !isEligibilityTextOnlyDocument(item));
  misplacedMissingCriteria.forEach((item) => {
    const text = eligibilityItemText(item);
    if (!missingInformation.some((existing) => eligibilityItemText(existing) === text)) {
      missingInformation.push(item);
    }
  });
  const uniqueMissingInformation = uniqueEligibilityItems(missingInformation);
  const uniqueMissingDocuments = uniqueEligibilityItems(missingDocuments);

  // --------------------------------------------------
  // SAVE / UNSAVE SCHEME
  // --------------------------------------------------

  const handleSave = () => {
    const currentSavedSchemes =
      getSavedSchemeIds();

    let updatedSchemes;

    if (
      currentSavedSchemes.includes(scheme.id)
    ) {
      updatedSchemes =
        currentSavedSchemes.filter(
          (id) => id !== scheme.id,
        );

      setIsSaved(false);
    } else {
      updatedSchemes = [
        ...currentSavedSchemes,
        scheme.id,
      ];

      setIsSaved(true);
    }

    localStorage.setItem(
      SAVED_SCHEMES_KEY,
      JSON.stringify(updatedSchemes),
    );

    window.dispatchEvent(
      new Event("saved-schemes-updated"),
    );
  };

  return (
    <div className="mx-auto max-w-[1450px]">
      {/* Back */}
      <Link
        to="/schemes"
        className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 transition hover:text-blue-700"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Explore Schemes
      </Link>

      {/* Hero */}
      <section className="mt-5 overflow-hidden rounded-3xl bg-gradient-to-r from-[#0b3473] via-[#124d9f] to-[#1d67c7] text-white shadow-lg shadow-blue-900/10">
        <div className="grid gap-8 px-6 py-8 sm:px-8 xl:grid-cols-[minmax(0,1fr)_320px] xl:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              {matchPercentage !== null && (
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold ${eligibilityStatusVariant(eligibilityStatus).key === "notEligible"
                    ? "bg-rose-400/20 text-rose-50"
                    : eligibilityStatusVariant(eligibilityStatus).key === "semi"
                      ? "bg-amber-400/20 text-amber-50"
                      : "bg-emerald-400/20 text-emerald-50"
                    }`}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {matchPercentage}% Profile Match
                </span>
              )}

              <span className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-blue-50">
                {scheme.category ||
                  "Government Scheme"}
              </span>

              {scheme.featured && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-400/20 px-3 py-1.5 text-xs font-semibold text-violet-50">
                  <Sparkles className="h-4 w-4" />
                  Recommended for You
                </span>
              )}
            </div>

            <h1 className="mt-5 max-w-4xl text-3xl font-bold leading-tight sm:text-4xl">
              {scheme.title}
            </h1>

            <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-blue-100">
              <span className="inline-flex items-center gap-2">
                <Building2 className="h-4 w-4" />
                {scheme.department ||
                  "Government Department"}
              </span>

              <span className="inline-flex items-center gap-2">
                <MapPin className="h-4 w-4" />
                {scheme.state ||
                  scheme.location ||
                  "India"}
              </span>
            </div>

            <p className="mt-5 max-w-4xl text-sm leading-7 text-blue-50 sm:text-base">
              {scheme.overview ||
                scheme.description ||
                "Government scheme information and application details."}
            </p>
          </div>

          {/* Eligibility */}
          <div className="rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white text-blue-700">
                <ShieldCheck className="h-6 w-6" />
              </div>

              <div>
                <p className="text-sm font-bold">
                  Eligibility Status
                </p>

                <p className="mt-1 text-xs text-blue-100">
                  Based on your saved profile
                </p>
              </div>
            </div>

            <div
              className={`mt-5 rounded-xl p-4 ${eligibilityStatusVariant(eligibilityStatus).key === "eligible"
                ? "bg-emerald-400/15"
                : eligibilityStatusVariant(eligibilityStatus).key === "semi"
                  ? "bg-amber-400/15"
                  : eligibilityStatusVariant(eligibilityStatus).key === "notEligible"
                    ? "bg-rose-400/15"
                    : "bg-slate-400/15"
                }`}
            >
              <p className="text-xs font-semibold text-white/90">
                Current result
              </p>

              <p className="mt-1 text-xl font-bold text-white">
                {eligibilityStatus || "Check your eligibility"}
              </p>

              <p className="mt-2 text-xs leading-5 text-white/80">
                {eligibilityStatus
                  ? "Final approval will be decided by the concerned department."
                  : "Use Check Full Eligibility to calculate your result for this scheme."}
              </p>
            </div>

            <button
              type="button"
              onClick={handleCheckEligibility}
              disabled={isCheckingEligibility}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-bold text-blue-700 transition hover:bg-blue-50 disabled:cursor-wait disabled:opacity-70"
            >
              {isCheckingEligibility ? (
                <>
                  <LoaderCircle className="h-4 w-4 animate-spin" />
                  Evaluating Eligibility
                </>
              ) : (
                <>
                  Check Full Eligibility
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </div>
      </section>

      {/* Summary */}
      <section className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          icon={IndianRupee}
          iconClass="bg-emerald-50 text-emerald-700"
          label="Main Benefit"
          value={
            scheme.benefit ||
            benefits[0] ||
            "Check official portal"
          }
        />

        <SummaryCard
          icon={CalendarDays}
          iconClass="bg-orange-50 text-orange-700"
          label="Application Deadline"
          value={
            scheme.deadline ||
            "Check official portal"
          }
        />

        <SummaryCard
          icon={Users}
          iconClass="bg-blue-50 text-blue-700"
          label="Scheme Reach"
          value={
            scheme.applicants ||
            scheme.state ||
            scheme.location ||
            "Eligible citizens"
          }
        />

        <SummaryCard
          icon={FileText}
          iconClass="bg-violet-50 text-violet-700"
          label="Documents Required"
          value={`${documents.length} documents`}
        />
      </section>

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <main className="space-y-6">
          {/* Eligibility Criteria */}
          <DetailSection
            icon={CheckCircle2}
            iconClass="bg-blue-50 text-blue-700"
            title="Eligibility Criteria"
            description="Basic conditions required for this scheme"
          >
            {eligibilityResult && (
              <div className="mb-5 grid gap-3 sm:grid-cols-2">
                {matchedCriteria.length > 0 && (
                  <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-4">
                    <p className="text-xs font-bold text-emerald-800">Matched criteria</p>
                    <ul className="mt-2 space-y-1 text-xs leading-5 text-emerald-900">
                      {matchedCriteria.map((item, index) => (
                        <li key={eligibilityItemKey(item, index)}>{eligibilityItemText(item)}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {failedCriteria.length > 0 && (
                  <div className="rounded-xl border border-rose-100 bg-rose-50 p-4">
                    <p className="text-xs font-bold text-rose-800">Criteria not met</p>
                    <ul className="mt-2 space-y-1 text-xs leading-5 text-rose-900">
                      {failedCriteria.map((item, index) => (
                        <li key={eligibilityItemKey(item, index)}>{eligibilityItemText(item)}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {uniqueMissingInformation.length > 0 && (
                  <div className="rounded-xl border border-amber-100 bg-amber-50 p-4">
                    <p className="text-xs font-bold text-amber-800">Missing profile information</p>
                    <ul className="mt-2 space-y-1 text-xs leading-5 text-amber-900">
                      {uniqueMissingInformation.map((item, index) => (
                        <li key={eligibilityItemKey(item, index)}>{eligibilityItemText(item)}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {uniqueMissingDocuments.length > 0 && (
                  <div className="rounded-xl border border-violet-100 bg-violet-50 p-4">
                    <p className="text-xs font-bold text-violet-800">Missing documents</p>
                    <ul className="mt-2 space-y-1 text-xs leading-5 text-violet-900">
                      {uniqueMissingDocuments.map((item, index) => (
                        <li key={eligibilityItemKey(item, index)}>{eligibilityItemText(item)}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
            <div className="space-y-3">
              {eligibilityCriteria.map(
                (criterion, index) => (
                  <div
                    key={`${criterion}-${index}`}
                    className="flex items-start gap-3 rounded-xl bg-slate-50 p-4"
                  >
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />

                    <p className="text-sm leading-6 text-slate-700">
                      {criterion}
                    </p>
                  </div>
                ),
              )}
            </div>

            <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4">
              <div className="flex items-start gap-3">
                <CircleAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />

                <p className="text-sm leading-6 text-amber-800">
                  Eligibility shown by JanSahayak AI
                  is guidance only. Final verification
                  and approval remain with the official
                  department.
                </p>
              </div>
            </div>
          </DetailSection>

          {/* Benefits */}
          <DetailSection
            icon={IndianRupee}
            iconClass="bg-emerald-50 text-emerald-700"
            title="Scheme Benefits"
            description="Assistance available under this scheme"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              {benefits.map(
                (benefit, index) => (
                  <div
                    key={`${benefit}-${index}`}
                    className="flex items-start gap-3 rounded-xl border border-emerald-100 bg-emerald-50 p-4"
                  >
                    <FileCheck2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />

                    <p className="text-sm font-semibold leading-6 text-emerald-900">
                      {benefit}
                    </p>
                  </div>
                ),
              )}
            </div>
          </DetailSection>

          {/* Documents */}
          <DetailSection
            icon={FileText}
            iconClass="bg-violet-50 text-violet-700"
            title="Required Documents"
            description="Keep these documents ready before applying"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              {documents.map(
                (document, index) => (
                  <div
                    key={`${document}-${index}`}
                    className="flex items-center gap-3 rounded-xl border border-slate-200 p-4"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-50 text-xs font-bold text-violet-700">
                      {index + 1}
                    </span>

                    <p className="text-sm font-semibold text-slate-700">
                      {document}
                    </p>
                  </div>
                ),
              )}
            </div>

            <Link
              to="/documents"
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-violet-50 px-4 py-3 text-sm font-bold text-violet-700 transition hover:bg-violet-100"
            >
              Open My Documents
              <ChevronRight className="h-4 w-4" />
            </Link>
          </DetailSection>

          {/* Application */}
          <DetailSection
            icon={FileCheck2}
            iconClass="bg-orange-50 text-orange-700"
            title="How to Apply"
            description="Follow these steps to submit your application"
          >
            <div className="space-y-4">
              {applicationSteps.map(
                (step, index) => (
                  <div
                    key={`${step}-${index}`}
                    className="flex gap-4"
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-700 text-sm font-bold text-white">
                      {index + 1}
                    </div>

                    <div className="flex-1 border-b border-slate-100 pb-4">
                      <p className="text-sm leading-6 text-slate-700">
                        {step}
                      </p>
                    </div>
                  </div>
                ),
              )}
            </div>
          </DetailSection>
        </main>

        {/* Sidebar */}
        <aside className="space-y-6">
          {/* Actions */}
          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-bold text-slate-900">
              Scheme Actions
            </h2>

            <p className="mt-1 text-sm leading-6 text-slate-500">
              Save this scheme, check your eligibility, or visit the official portal.
            </p>

            <button
              type="button"
              onClick={handleSave}
              className={`mt-5 flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-bold transition ${isSaved
                ? "border-blue-200 bg-blue-50 text-blue-700"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
            >
              <Bookmark
                className={`h-5 w-5 ${isSaved ? "fill-current" : ""
                  }`}
              />

              {isSaved
                ? "Scheme Saved"
                : "Save Scheme"}
            </button>

            <button
              type="button"
              onClick={handleCheckEligibility}
              disabled={isCheckingEligibility}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-blue-50 px-4 py-3 text-sm font-bold text-blue-700 transition hover:bg-blue-100 disabled:cursor-wait disabled:opacity-70"
            >
              {isCheckingEligibility ? (
                <>
                  <LoaderCircle className="h-5 w-5 animate-spin" />
                  Checking Eligibility
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-5 w-5" />
                  Check My Eligibility
                </>
              )}
            </button>

            {eligibilityError && (
              <p className="mt-3 rounded-xl bg-rose-50 p-3 text-sm text-rose-700" role="alert">
                {eligibilityError}
              </p>
            )}

            {eligibilityResult && (
              <div
                className={`mt-4 rounded-xl border p-4 ${eligibilityStatusVariant(eligibilityStatus).badge
                  }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-bold">
                    Scheme eligibility
                  </p>
                  <span className="text-lg font-bold">
                    {notEvaluated
                      ? "Not Evaluated"
                      : matchPercentage !== null
                        ? `${matchPercentage}%`
                        : "Unable to Calculate"}
                  </span>
                </div>

                {matchPercentage !== null ? (
                  <div
                    className="mt-3 h-2 overflow-hidden rounded-full bg-slate-200"
                    role="progressbar"
                    aria-label={`${scheme.title} eligibility match`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={matchPercentage}
                  >
                    <div
                      className={`h-full rounded-full transition-all ${eligibilityStatusVariant(eligibilityStatus).key === "notEligible"
                          ? "bg-rose-500"
                          : eligibilityStatusVariant(eligibilityStatus).key === "semi"
                            ? "bg-amber-500"
                            : "bg-emerald-600"
                        }`}
                      style={{ width: `${matchPercentage}%` }}
                    />
                  </div>
                ) : (
                  <p className="mt-2 text-xs leading-5">
                    {notEvaluated
                      ? "This scheme has no applicable eligibility criteria to evaluate against your profile."
                      : "Eligibility percentage was not provided for this scheme."}
                  </p>
                )}
              </div>
            )}

            {scheme.officialWebsite ? (
              <a
                href={scheme.officialWebsite}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-slate-800 px-4 py-3 text-sm font-bold text-white transition hover:bg-slate-900"
              >
                Visit Official Portal
                <ExternalLink className="h-4 w-4" />
              </a>
            ) : (
              <button
                type="button"
                disabled
                className="mt-3 flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-xl bg-slate-300 px-4 py-3 text-sm font-bold text-white"
              >
                Official Link Unavailable
              </button>
            )}
          </section>

          {/* Dates */}
          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-3">
              <CalendarDays className="h-5 w-5 text-orange-600" />

              <h2 className="text-lg font-bold text-slate-900">
                Important Dates
              </h2>
            </div>

            <div className="mt-5 space-y-3">
              {importantDates.map(
                (date, index) => (
                  <article
                    key={`${date.label}-${date.value}-${index}`}
                    className="rounded-xl bg-orange-50 p-4"
                  >
                    <p className="text-xs font-semibold text-orange-700">
                      {date.label}
                    </p>

                    <p className="mt-1 text-sm font-bold text-orange-900">
                      {date.value}
                    </p>
                  </article>
                ),
              )}
            </div>
          </section>

          {/* Official Information */}
          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-3">
              <Globe2 className="h-5 w-5 text-blue-700" />

              <h2 className="text-lg font-bold text-slate-900">
                Official Information
              </h2>
            </div>

            <div className="mt-5 space-y-4">
              <div>
                <p className="text-xs font-semibold text-slate-400">
                  Department
                </p>

                <p className="mt-1 text-sm font-bold leading-6 text-slate-800">
                  {scheme.department ||
                    "Government Department"}
                </p>
              </div>

              <div>
                <p className="text-xs font-semibold text-slate-400">
                  Coverage
                </p>

                <p className="mt-1 text-sm font-bold text-slate-800">
                  {scheme.state ||
                    scheme.location ||
                    "India"}
                </p>
              </div>

              {scheme.helpline && (
                <div>
                  <p className="text-xs font-semibold text-slate-400">
                    Helpline
                  </p>

                  <p className="mt-1 inline-flex items-center gap-2 text-sm font-bold text-slate-800">
                    <Phone className="h-4 w-4 text-blue-700" />
                    {scheme.helpline}
                  </p>
                </div>
              )}
            </div>

            <div className="mt-5 flex items-start gap-3 rounded-xl bg-emerald-50 p-4">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />

              <p className="text-xs leading-5 text-emerald-800">
                Scheme information should be confirmed
                from the official department portal
                before applying.
              </p>
            </div>
          </section>

          {/* AI */}
          <section className="rounded-3xl bg-gradient-to-br from-[#062d63] to-[#0a4f9f] p-5 text-white">
            <h2 className="text-lg font-bold">
              Still have questions?
            </h2>

            <p className="mt-2 text-sm leading-6 text-blue-100">
              Ask JanSahayak AI about eligibility,
              documents and the application process.
            </p>

            <Link
              to="/chat"
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-bold text-blue-700 hover:bg-blue-50"
            >
              Ask AI Assistant
              <ArrowRight className="h-4 w-4" />
            </Link>
          </section>
        </aside>
      </div>
    </div>
  );
}

function SummaryCard({
  icon: Icon,
  iconClass,
  label,
  value,
}) {
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div
        className={`flex h-11 w-11 items-center justify-center rounded-xl ${iconClass}`}
      >
        <Icon className="h-5 w-5" />
      </div>

      <p className="mt-4 text-xs font-bold uppercase tracking-wide text-slate-400">
        {label}
      </p>

      <p className="mt-2 text-sm font-bold leading-6 text-slate-900">
        {value}
      </p>
    </article>
  );
}

function DetailSection({
  icon: Icon,
  iconClass,
  title,
  description,
  children,
}) {
  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
      <div className="flex items-center gap-3">
        <div
          className={`flex h-11 w-11 items-center justify-center rounded-xl ${iconClass}`}
        >
          <Icon className="h-5 w-5" />
        </div>

        <div>
          <h2 className="text-xl font-bold text-slate-900">
            {title}
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            {description}
          </p>
        </div>
      </div>

      <div className="mt-6">
        {children}
      </div>
    </section>
  );
}

export default SchemeDetailPage;