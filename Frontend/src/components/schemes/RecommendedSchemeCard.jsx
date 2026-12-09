import {
  ArrowRight,
  Bookmark,
  Building2,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CircleAlert,
  FileText,
  IndianRupee,
  MapPin,
  Sparkles,
  XCircle,
  ExternalLink,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import {
  eligibilityItemKey,
  eligibilityItemText,
} from "../../utils/eligibilityDisplay";

function RecommendedSchemeCard({
  scheme,
  isSaved,
  onSave,
}) {
  const [showReason, setShowReason] = useState(false);

  const statusStyles = {
    eligible: {
      badge: "bg-emerald-50 text-emerald-700",
      border: "border-emerald-200",
      icon: CheckCircle2,
    },
    possible: {
      badge: "bg-amber-50 text-amber-700",
      border: "border-amber-200",
      icon: CircleAlert,
    },
    incomplete: {
      badge: "bg-blue-50 text-blue-700",
      border: "border-blue-200",
      icon: FileText,
    },
    "not-eligible": {
      badge: "bg-rose-50 text-rose-700",
      border: "border-rose-200",
      icon: XCircle,
    },
  };

  const status =
    statusStyles[scheme.eligibilityType] ||
    statusStyles.incomplete;

  const StatusIcon = status.icon;
  const isNotEligible = scheme.eligibilityType === "not-eligible";
  const reasonItems = Array.isArray(scheme.reasons) && scheme.reasons.length > 0
    ? scheme.reasons
    : scheme.ineligibleCriteria || [];
  const matchedItems = Array.isArray(scheme.matchedCriteria) && scheme.matchedCriteria.length > 0
    ? scheme.matchedCriteria
    : scheme.eligibleCriteria || [];
  const missingItems = scheme.missingInformation || [];

  return (
    <article
      className={`rounded-3xl border bg-white p-5 shadow-sm transition hover:shadow-md sm:p-6 ${status.border}`}
    >
      <div className="flex flex-col gap-5 xl:flex-row xl:items-start xl:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-50 px-3 py-1 text-[11px] font-bold text-violet-700">
              <Sparkles className="h-3.5 w-3.5" />
              {typeof scheme.matchPercentage === "number"
                ? `${scheme.matchPercentage}% Profile Match`
                : "Profile Match Not Provided"}
            </span>

            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold ${status.badge}`}
            >
              <StatusIcon className="h-3.5 w-3.5" />
              {scheme.eligibilityStatus || (isNotEligible ? "Not Eligible" : "Eligible")}
            </span>

            <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-600">
              {scheme.category}
            </span>
          </div>

          <h2 className="mt-4 text-xl font-bold text-slate-900">
            {scheme.title}
          </h2>

          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <Building2 className="h-4 w-4 text-blue-700" />
              {scheme.department || scheme.ministry || "Government Department"}
            </span>

            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-4 w-4 text-blue-700" />
              {scheme.location || (scheme.states?.length > 0 ? scheme.states.join(", ") : "All India")}
            </span>
          </div>

          <p className="mt-4 max-w-4xl text-sm leading-6 text-slate-600">
            {scheme.description}
          </p>

          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl bg-emerald-50 p-3">
              <div className="flex items-center gap-2 text-emerald-700">
                <IndianRupee className="h-4 w-4" />
                <span className="text-xs font-bold">
                  Benefit
                </span>
              </div>

              <p className="mt-1 text-xs font-semibold leading-5 text-emerald-900">
                {scheme.benefit || (scheme.benefits?.[0]) || "Government Support Scheme"}
              </p>
            </div>

            <div className="rounded-xl bg-orange-50 p-3">
              <div className="flex items-center gap-2 text-orange-700">
                <CalendarDays className="h-4 w-4" />
                <span className="text-xs font-bold">
                  Application Mode
                </span>
              </div>

              <p className="mt-1 text-xs font-semibold leading-5 text-orange-900">
                {scheme.applicationMode || "Online Portal"}
              </p>
            </div>

            <div className="rounded-xl bg-violet-50 p-3">
              <div className="flex items-center gap-2 text-violet-700">
                <FileText className="h-4 w-4" />
                <span className="text-xs font-bold">
                  Documents
                </span>
              </div>

              <p className="mt-1 text-xs font-semibold leading-5 text-violet-900">
                {(scheme.requiredDocuments?.length || 0)} required
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowReason((current) => !current)}
            className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-blue-700 hover:underline"
          >
            {isNotEligible ? "Why am I ineligible?" : "Why is this recommended?"}

            {showReason ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </button>

          {showReason && (
            <div className={`mt-4 rounded-2xl border p-4 ${isNotEligible ? "border-rose-100 bg-rose-50/50" : "border-blue-100 bg-blue-50"}`}>
              <h3 className={`text-sm font-bold ${isNotEligible ? "text-rose-900" : "text-blue-900"}`}>
                {isNotEligible ? "Eligibility Criteria Failed" : "Profile matching evaluation"}
              </h3>

              {reasonItems.length > 0 && (
                <div className="mt-3 space-y-2">
                  {reasonItems.map((reason, index) => (
                    <div
                      key={eligibilityItemKey(reason, index)}
                      className="flex items-start gap-2"
                    >
                      {isNotEligible ? (
                        <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                      ) : (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      )}

                      <p className={`text-xs leading-5 ${isNotEligible ? "text-rose-800 font-medium" : "text-blue-800"}`}>
                        {eligibilityItemText(reason)}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {matchedItems.length > 0 && !isNotEligible && (
                <div className="mt-3 space-y-2">
                  {matchedItems.map((matched, index) => (
                    <div key={eligibilityItemKey(matched, index)} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      <p className="text-xs leading-5 text-blue-800">{eligibilityItemText(matched)}</p>
                    </div>
                  ))}
                </div>
              )}

              {missingItems.length > 0 && (
                <div className="mt-4 border-t border-blue-200 pt-4">
                  <p className="text-xs font-bold text-amber-800">
                    Missing profile information required to complete eligibility check:
                  </p>

                  <div className="mt-2 flex flex-wrap gap-2">
                    {missingItems.map((item, index) => (
                      <span
                        key={eligibilityItemKey(item, index)}
                        className="rounded-lg bg-amber-100 px-3 py-1.5 text-[11px] font-semibold text-amber-800"
                      >
                        {eligibilityItemText(item)}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex shrink-0 flex-col gap-3 sm:flex-row xl:w-44 xl:flex-col">
          <button
            type="button"
            onClick={() => onSave(scheme.id)}
            className={`inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-bold transition ${
              isSaved
                ? "border-blue-200 bg-blue-50 text-blue-700"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            <Bookmark
              className={`h-4 w-4 ${
                isSaved ? "fill-current" : ""
              }`}
            />

            {isSaved ? "Saved" : "Save Scheme"}
          </button>

          {scheme.eligibilityType === "incomplete" ? (
            <Link
              to="/profile"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-3 text-sm font-bold text-white transition hover:bg-amber-600"
            >
              Complete Profile
              <ArrowRight className="h-4 w-4" />
            </Link>
          ) : (
            <Link
              to={`/schemes/${scheme.id}`}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-3 text-sm font-bold text-white transition hover:bg-blue-800"
            >
              View Details
              <ArrowRight className="h-4 w-4" />
            </Link>
          )}

          {scheme.applicationLink && (
            <a
              href={scheme.applicationLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Official Portal
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>
      </div>
    </article>
  );
}

export default RecommendedSchemeCard;
