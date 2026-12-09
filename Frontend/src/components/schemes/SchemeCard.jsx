import {
  ArrowRight,
  Bookmark,
  Building2,
  CalendarDays,
  CheckCircle2,
  FileText,
  IndianRupee,
  MapPin,
  Sparkles,
  Users,
} from "lucide-react";
import { Link } from "react-router";
import { eligibilityStatusVariant } from "../../utils/eligibilityDisplay";

function SchemeCard({ scheme, isSaved, onSave }) {
  const hasMatch = scheme.matchPercentage !== null && scheme.matchPercentage !== undefined;
  // Colour follows the backend eligibility status when present; the
  // percentage alone is only a fallback for legacy data.
  const statusVariant = eligibilityStatusVariant(scheme.eligibilityStatus);
  const hasStatus = Boolean(scheme.eligibilityStatus);
  const matchClass = hasStatus
    ? statusVariant.badge
    : !hasMatch
      ? "bg-slate-100 text-slate-500"
      : scheme.matchPercentage >= 85
        ? "bg-emerald-50 text-emerald-700"
        : scheme.matchPercentage >= 70
          ? "bg-amber-50 text-amber-700"
          : "bg-slate-100 text-slate-600";

  return (
    <article className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-300 hover:shadow-md sm:p-6">
      <div className="flex flex-col gap-5 xl:flex-row xl:items-start xl:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold ${matchClass}`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {hasMatch
                ? `${scheme.matchPercentage}% Match`
                : "Eligibility not checked"}
            </span>

            {hasStatus && (
              <span
                className={`rounded-full px-3 py-1 text-[11px] font-bold ${statusVariant.badge}`}
              >
                {scheme.eligibilityStatus}
              </span>
            )}

            <span className="rounded-full bg-blue-50 px-3 py-1 text-[11px] font-semibold text-blue-700">
              {scheme.category}
            </span>

            {scheme.featured && (
              <span className="inline-flex items-center gap-1 rounded-full bg-violet-50 px-3 py-1 text-[11px] font-semibold text-violet-700">
                <Sparkles className="h-3.5 w-3.5" />
                Recommended
              </span>
            )}
          </div>

          <h2 className="mt-4 text-xl font-bold text-slate-900">
            {scheme.title}
          </h2>

          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <Building2 className="h-4 w-4 text-blue-700" />
              {scheme.department}
            </span>

            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-4 w-4 text-blue-700" />
              {scheme.state}
            </span>
          </div>

          <p className="mt-4 max-w-4xl text-sm leading-6 text-slate-600">
            {scheme.description}
          </p>

          <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-xl bg-emerald-50 p-3">
              <div className="flex items-center gap-2 text-emerald-700">
                <IndianRupee className="h-4 w-4" />

                <span className="text-xs font-bold">Benefits</span>
              </div>

              <p className="mt-1 text-xs font-semibold text-emerald-800">
                {scheme.benefit}
              </p>
            </div>

            <div className="rounded-xl bg-orange-50 p-3">
              <div className="flex items-center gap-2 text-orange-700">
                <CalendarDays className="h-4 w-4" />

                <span className="text-xs font-bold">Deadline</span>
              </div>

              <p className="mt-1 text-xs font-semibold text-orange-800">
                {scheme.deadline}
              </p>
            </div>

            <div className="rounded-xl bg-blue-50 p-3">
              <div className="flex items-center gap-2 text-blue-700">
                <Users className="h-4 w-4" />

                <span className="text-xs font-bold">Reach</span>
              </div>

              <p className="mt-1 text-xs font-semibold text-blue-800">
                {scheme.applicants}
              </p>
            </div>

            <div className="rounded-xl bg-violet-50 p-3">
              <div className="flex items-center gap-2 text-violet-700">
                <FileText className="h-4 w-4" />

                <span className="text-xs font-bold">Documents</span>
              </div>

              <p className="mt-1 text-xs font-semibold text-violet-800">
                {(scheme.requiredDocuments || scheme.documents || []).length} required
              </p>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            {(scheme.requiredDocuments || scheme.documents || []).slice(0, 3).map((document) => (
              <span
                key={document}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] font-semibold text-slate-600"
              >
                {document}
              </span>
            ))}
          </div>
        </div>

        <div className="flex shrink-0 flex-col gap-3 sm:flex-row xl:w-44 xl:flex-col">
          <button
            type="button"
            onClick={() => onSave(scheme.id)}
            className={`inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-bold transition ${isSaved
                ? "border-blue-200 bg-blue-50 text-blue-700"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
          >
            <Bookmark className={`h-4 w-4 ${isSaved ? "fill-current" : ""}`} />

            {isSaved ? "Saved" : "Save Scheme"}
          </button>

          <Link
            to={`/schemes/${scheme.id}`}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-3 text-sm font-bold text-white transition hover:bg-blue-800"
          >
            View Details
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </article>
  );
}

export default SchemeCard;
