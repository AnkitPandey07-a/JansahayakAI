import {
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Eye,
  IndianRupee,
  MapPin,
  RefreshCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";

import eligibilityService from "../../services/eligibilityService";
import schemeService from "../../services/schemeService";
import { eligibilitySchemeId } from "../../utils/eligibilityDisplay";

const SAVED_SCHEMES_KEY = "jansahayak-saved-schemes";

const recentlyViewedSchemes = [];

function getSavedSchemeIds() {
  try {
    const stored = localStorage.getItem(SAVED_SCHEMES_KEY);

    if (!stored) {
      return [];
    }

    const parsed = JSON.parse(stored);

    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function SavedSchemesPage() {
  const [savedIds, setSavedIds] = useState(getSavedSchemeIds);
  const [savedSchemes, setSavedSchemes] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  useEffect(() => {
    const refreshSavedIds = () => setSavedIds(getSavedSchemeIds());
    window.addEventListener("saved-schemes-updated", refreshSavedIds);
    window.addEventListener("storage", refreshSavedIds);

    return () => {
      window.removeEventListener("saved-schemes-updated", refreshSavedIds);
      window.removeEventListener("storage", refreshSavedIds);
    };
  }, []);

  useEffect(() => {
    const loadSavedSchemes = async () => {
      setIsLoading(true);

      try {
        const normalizedSavedIds = savedIds.map((id) => String(id));
        const [schemesResponse, eligibilityResponse] = await Promise.allSettled([
          schemeService.getSchemes(),
          eligibilityService.getMyEligibleSchemes(),
        ]);

        const eligibilityMap = new Map();
        if (eligibilityResponse.status === "fulfilled") {
          const data = eligibilityResponse.value?.data || eligibilityResponse.value;
          const evaluatedSchemes = [
            ...(Array.isArray(data?.eligibleSchemes) ? data.eligibleSchemes : []),
            ...(Array.isArray(data?.incompleteProfileSchemes) ? data.incompleteProfileSchemes : []),
            ...(Array.isArray(data?.ineligibleSchemes) ? data.ineligibleSchemes : []),
          ];

          evaluatedSchemes.forEach((scheme) => {
            const id = eligibilitySchemeId(scheme);
            if (id) {
              eligibilityMap.set(id, scheme);
            }
          });
        }

        if (schemesResponse.status === "rejected") {
          throw schemesResponse.reason;
        }

        const responseData = schemesResponse.value?.data || schemesResponse.value;
        const schemes = Array.isArray(responseData) ? responseData : [];

        const liveSavedSchemes = schemes
          .filter((scheme) => {
            const id = String(scheme._id || scheme.id || "");
            return normalizedSavedIds.includes(id);
          })
          .map((scheme) => {
            const id = String(scheme._id || scheme.id || "");
            const evaluation = eligibilityMap.get(id);
            const eligibilityStatus =
              evaluation?.eligibilityStatus ||
              evaluation?.evaluation?.status ||
              "Eligible";

            let eligibilityType = "eligible";
            if (
              eligibilityStatus === "Incomplete Profile" ||
              eligibilityStatus === "Profile Incomplete"
            ) {
              eligibilityType = "incomplete";
            } else if (
              eligibilityStatus === "Not Eligible" ||
              eligibilityStatus === "Ineligible"
            ) {
              eligibilityType = "not-eligible";
            }

            return {
              ...scheme,
              id,
              title: scheme.title || "Untitled Scheme",
              department: scheme.ministry || scheme.department || "Government Department",
              category: scheme.category || "General",
              location: scheme.location || (
                Array.isArray(scheme.eligibility?.states) && scheme.eligibility.states.length > 0
                  ? scheme.eligibility.states.join(", ")
                  : "All India"
              ),
              benefit: scheme.benefits?.[0] || scheme.benefit || "Government Support Scheme",
              deadline: scheme.deadline || "Check official portal",
              matchPercentage:
                typeof evaluation?.matchPercentage === "number"
                  ? evaluation.matchPercentage
                  : null,
              eligibilityType,
              eligibilityStatus,
              savedOn: "Recently saved",
            };
          });

        setSavedSchemes(liveSavedSchemes);
      } catch (error) {
        console.error("Failed to load saved schemes:", error);
        setSavedSchemes([]);
      } finally {
        setIsLoading(false);
      }
    };

    loadSavedSchemes();
  }, [savedIds]);

  const categories = useMemo(
    () => [
      "all",
      ...new Set(savedSchemes.map((scheme) => scheme.category)),
    ],
    [savedSchemes],
  );

  const filteredSchemes = useMemo(() => {
    const normalizedSearch = searchQuery.trim().toLowerCase();

    return savedSchemes.filter((scheme) => {
      const matchesSearch =
        !normalizedSearch ||
        scheme.title.toLowerCase().includes(normalizedSearch) ||
        scheme.department.toLowerCase().includes(normalizedSearch) ||
        scheme.category.toLowerCase().includes(normalizedSearch);

      const matchesCategory =
        categoryFilter === "all" ||
        scheme.category === categoryFilter;

      const matchesStatus =
        statusFilter === "all" ||
        scheme.eligibilityType === statusFilter;

      return matchesSearch && matchesCategory && matchesStatus;
    });
  }, [
    categoryFilter,
    savedSchemes,
    searchQuery,
    statusFilter,
  ]);

  const eligibleCount = savedSchemes.filter(
    (scheme) => scheme.eligibilityType === "eligible",
  ).length;

  const pendingCount = savedSchemes.filter(
    (scheme) => scheme.eligibilityType === "incomplete",
  ).length;

  const removeScheme = (schemeId) => {
    const updatedIds = savedIds.filter((id) => id !== schemeId);

    setSavedIds(updatedIds);

    localStorage.setItem(
      SAVED_SCHEMES_KEY,
      JSON.stringify(updatedIds),
    );
  };

  const resetFilters = () => {
    setSearchQuery("");
    setCategoryFilter("all");
    setStatusFilter("all");
  };

  return (
    <div className="mx-auto max-w-[1500px]">
      {/* HERO */}
      <section className="overflow-hidden rounded-3xl bg-gradient-to-r from-[#0b3473] via-[#1451a4] to-[#246fd3] p-6 text-white shadow-lg shadow-blue-900/10 sm:p-8">
        <div className="grid gap-7 xl:grid-cols-[minmax(0,1fr)_340px] xl:items-center">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-blue-50">
              <BookmarkCheck className="h-4 w-4" />
              Saved citizen benefits
            </div>

            <h1 className="mt-4 text-3xl font-bold sm:text-4xl">
              Saved Schemes
            </h1>

            <p className="mt-3 max-w-3xl text-sm leading-7 text-blue-100 sm:text-base">
              Review schemes saved for later and check their eligibility.
            </p>
          </div>

          <div className="rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-bold">
                  Saved schemes summary
                </p>

                <p className="mt-1 text-xs text-blue-100">
                  Your bookmarked opportunities
                </p>
              </div>

              <span className="text-3xl font-bold">
                {savedSchemes.length}
              </span>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2">
              <div className="rounded-xl bg-white/10 p-3 text-center">
                <p className="text-lg font-bold">{eligibleCount}</p>
                <p className="mt-1 text-[10px] text-blue-100">
                  Eligible
                </p>
              </div>

              <div className="rounded-xl bg-white/10 p-3 text-center">
                <p className="text-lg font-bold">{pendingCount}</p>
                <p className="mt-1 text-[10px] text-blue-100">
                  Profile Incomplete
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SUMMARY */}
      <section className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <SummaryCard
          title="Total Saved"
          value={savedSchemes.length}
          description="Schemes saved for future review"
          icon={Bookmark}
          iconClass="bg-blue-50 text-blue-700"
        />

        <SummaryCard
          title="Eligible"
          value={eligibleCount}
          description="Saved schemes matching your profile"
          icon={CheckCircle2}
          iconClass="bg-emerald-50 text-emerald-700"
        />

        <SummaryCard
          title="Eligibility Pending"
          value={pendingCount}
          description="Additional information required"
          icon={Clock3}
          iconClass="bg-amber-50 text-amber-700"
        />
      </section>

      {/* FILTERS */}
      <section className="mt-6 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="grid gap-4 xl:grid-cols-[minmax(260px,1fr)_220px_220px_auto]">
          <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50 px-4 focus-within:border-blue-500 focus-within:ring-4 focus-within:ring-blue-100">
            <Search className="h-4 w-4 shrink-0 text-slate-400" />

            <input
              type="search"
              value={searchQuery}
              onChange={(event) =>
                setSearchQuery(event.target.value)
              }
              placeholder="Search saved schemes..."
              className="w-full bg-transparent px-3 py-3 text-sm text-slate-800 outline-none"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(event) =>
              setCategoryFilter(event.target.value)
            }
            className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 outline-none focus:border-blue-500"
          >
            {categories.map((category) => (
              <option key={category} value={category}>
                {category === "all"
                  ? "All Categories"
                  : category}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(event) =>
              setStatusFilter(event.target.value)
            }
            className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 outline-none focus:border-blue-500"
          >
            <option value="all">All Eligibility Status</option>
            <option value="eligible">Eligible</option>
            <option value="incomplete">Profile Incomplete</option>
            <option value="not-eligible">Not Eligible</option>
          </select>

          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
          >
            <RefreshCcw className="h-4 w-4" />
            Reset
          </button>
        </div>
      </section>

      {/* CONTENT */}
      <div className="mt-6 grid gap-6 2xl:grid-cols-[minmax(0,1fr)_350px]">
        <main>
          <div className="mb-5">
            <h2 className="text-xl font-bold text-slate-900">
              Your saved schemes
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              {filteredSchemes.length} saved schemes found
            </p>
          </div>

          {isLoading ? (
            <div className="flex min-h-[300px] flex-col items-center justify-center rounded-3xl border border-slate-200 bg-white p-12">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
              <p className="mt-4 text-sm font-semibold text-slate-700">
                Loading saved schemes...
              </p>
            </div>
          ) : filteredSchemes.length > 0 ? (
            <div className="space-y-5">
              {filteredSchemes.map((scheme) => (
                <SavedSchemeCard
                  key={scheme.id}
                  scheme={scheme}
                  onRemove={() => removeScheme(scheme.id)}
                />
              ))}
            </div>
          ) : (
            <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
              <Bookmark className="mx-auto h-12 w-12 text-slate-300" />

              <h2 className="mt-4 text-xl font-bold text-slate-900">
                No saved schemes found
              </h2>

              <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-500">
                You have not saved any scheme matching the selected
                filters.
              </p>

              <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={resetFilters}
                  className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50"
                >
                  Reset Filters
                </button>

                <Link
                  to="/recommended-schemes"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-3 text-sm font-bold text-white hover:bg-blue-800"
                >
                  Explore Recommendations
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          )}
        </main>

        {/* RIGHT SIDEBAR */}
        <aside className="space-y-6">
          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-3">
              <Eye className="h-5 w-5 text-blue-700" />

              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Recently Viewed
                </h2>

                <p className="mt-1 text-xs text-slate-500">
                  Schemes you viewed recently
                </p>
              </div>
            </div>

            <div className="mt-5 space-y-3">
              {recentlyViewedSchemes.length === 0 ? (
                <p className="py-4 text-center text-xs text-slate-400">
                  No recently viewed schemes yet.
                </p>
              ) : (
                recentlyViewedSchemes.map((scheme) => (
                  <Link
                    key={scheme.id}
                    to={`/schemes/${scheme.id}`}
                    className="block rounded-xl border border-slate-100 p-4 transition hover:border-blue-200 hover:bg-blue-50"
                  >
                    <p className="text-sm font-bold leading-5 text-slate-800">
                      {scheme.title}
                    </p>

                    <div className="mt-2 flex items-center justify-between gap-3">
                      <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold text-slate-600">
                        {scheme.category}
                      </span>

                      <span className="text-[10px] font-semibold text-slate-400">
                        {scheme.viewedOn}
                      </span>
                    </div>
                  </Link>
                ))
              )}
            </div>
          </section>

          <section className="rounded-3xl bg-gradient-to-br from-[#062d63] to-[#0b4f9e] p-5 text-white">
            <Sparkles className="h-8 w-8 text-blue-200" />

            <h2 className="mt-4 text-lg font-bold">
              Find more relevant schemes
            </h2>

            <p className="mt-2 text-sm leading-6 text-blue-100">
              Review personalized recommendations generated from your
              profile.
            </p>

            <Link
              to="/recommended-schemes"
              className="mt-5 flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-bold text-blue-700 hover:bg-blue-50"
            >
              View Recommendations
              <ArrowRight className="h-4 w-4" />
            </Link>
          </section>
        </aside>
      </div>

      {/* INFO */}
      <section className="mt-6 flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />

        <p className="text-sm leading-6 text-emerald-800">
          Saved schemes are currently stored in your browser&apos;s
          local storage. Later, backend integration will save them
          permanently against the registered user&apos;s account.
        </p>
      </section>
    </div>
  );
}

function SavedSchemeCard({ scheme, onRemove }) {
  const statusStyles = {
    incomplete: {
      badge: "bg-amber-50 text-amber-700",
      icon: Clock3,
    },
    "not-eligible": {
      badge: "bg-rose-50 text-rose-700",
      icon: Clock3,
    },
    eligible: {
      badge: "bg-emerald-50 text-emerald-700",
      icon: CheckCircle2,
    },
  };

  const status =
    statusStyles[scheme.eligibilityType] ||
    statusStyles.eligible;

  const StatusIcon = status.icon;

  return (
    <article className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-300 hover:shadow-md sm:p-6">
      <div className="flex flex-col gap-6 xl:flex-row xl:items-start xl:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-50 px-3 py-1 text-[11px] font-bold text-violet-700">
              <Sparkles className="h-3.5 w-3.5" />
              {scheme.matchPercentage}% Profile Match
            </span>

            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold ${status.badge}`}
            >
              <StatusIcon className="h-3.5 w-3.5" />
              {scheme.eligibilityStatus}
            </span>

            <span className="rounded-full bg-blue-50 px-3 py-1 text-[11px] font-semibold text-blue-700">
              {scheme.category}
            </span>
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
              {scheme.location}
            </span>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl bg-emerald-50 p-3">
              <div className="flex items-center gap-2 text-emerald-700">
                <IndianRupee className="h-4 w-4" />
                <span className="text-xs font-bold">Benefit</span>
              </div>

              <p className="mt-1 text-xs font-semibold leading-5 text-emerald-900">
                {scheme.benefit}
              </p>
            </div>

            <div className="rounded-xl bg-orange-50 p-3">
              <div className="flex items-center gap-2 text-orange-700">
                <CalendarDays className="h-4 w-4" />
                <span className="text-xs font-bold">Deadline</span>
              </div>

              <p className="mt-1 text-xs font-semibold leading-5 text-orange-900">
                {scheme.deadline}
              </p>
            </div>

            <div className="rounded-xl bg-blue-50 p-3">
              <div className="flex items-center gap-2 text-blue-700">
                <BookmarkCheck className="h-4 w-4" />
                <span className="text-xs font-bold">Saved On</span>
              </div>

              <p className="mt-1 text-xs font-semibold leading-5 text-blue-900">
                {scheme.savedOn}
              </p>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 flex-col gap-3 sm:flex-row xl:w-44 xl:flex-col">
          <Link
            to={`/schemes/${scheme.id}`}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-3 text-sm font-bold text-white transition hover:bg-blue-800"
          >
            View Details
            <ArrowRight className="h-4 w-4" />
          </Link>

          <Link
            to="/eligibility-checker"
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm font-bold text-blue-700 hover:bg-blue-100"
          >
            Check Eligibility
          </Link>

          <button
            type="button"
            onClick={onRemove}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 px-4 py-3 text-sm font-bold text-red-600 transition hover:bg-red-50"
          >
            <Trash2 className="h-4 w-4" />
            Remove
          </button>
        </div>
      </div>
    </article>
  );
}

function SummaryCard({
  title,
  value,
  description,
  icon: Icon,
  iconClass,
}) {
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-slate-500">
            {title}
          </p>

          <p className="mt-2 text-3xl font-bold text-slate-900">
            {value}
          </p>
        </div>

        <div
          className={`flex h-11 w-11 items-center justify-center rounded-xl ${iconClass}`}
        >
          <Icon className="h-5 w-5" />
        </div>
      </div>

      <p className="mt-3 text-xs leading-5 text-slate-500">
        {description}
      </p>
    </article>
  );
}

export default SavedSchemesPage;