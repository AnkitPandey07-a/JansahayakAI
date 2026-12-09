import {
  CircleAlert,
  Filter,
  RefreshCcw,
  Search,
  ShieldCheck,
  Sparkles,
  UserRound,
  XCircle,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router";

import RecommendedSchemeCard from "../../components/schemes/RecommendedSchemeCard";
import { useAuth } from "../../context/AuthContext";
import eligibilityService from "../../services/eligibilityService";
import { eligibilitySchemeId } from "../../utils/eligibilityDisplay";
import { getProfileCompletion } from "../../utils/profileCompletion";

const SAVED_SCHEMES_KEY = "jansahayak-saved-schemes";

function getSavedSchemeIds() {
  try {
    const savedValue = localStorage.getItem(SAVED_SCHEMES_KEY);
    return savedValue ? JSON.parse(savedValue) : [];
  } catch (error) {
    console.error("Unable to read saved schemes:", error);
    return [];
  }
}

function RecommendedSchemesPage() {
  const { user } = useAuth();

  // Stable references so they don't trigger spurious hook dependency warnings.
  const citizenProfile = useMemo(() => user?.profile || {}, [user]);
  const citizenKey = useMemo(
    () => String(user?._id || user?.id || user?.email || "anonymous"),
    [user],
  );
  const profileKey = useMemo(() => JSON.stringify(user?.profile), [user]);

  // ── State ────────────────────────────────────────────────────────────────
  const [schemes, setSchemes] = useState([]);
  const [counts, setCounts] = useState({
    totalEvaluated: 0,
    recommendedCount: 0,
    profileRequired: 0,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [sortBy, setSortBy] = useState("match");
  const [savedSchemes, setSavedSchemes] = useState(getSavedSchemeIds);

  // Race-condition guard: ignore responses from superseded requests.
  const requestSequence = useRef(0);

  // ── Data fetching ─────────────────────────────────────────────────────────
  const fetchRecommendations = useCallback(async () => {
    const requestId = ++requestSequence.current;
    setIsLoading(true);
    setError(null);
    // Clear stale data immediately so the user never sees old results.
    setSchemes([]);
    setCounts({ totalEvaluated: 0, recommendedCount: 0, profileRequired: 0 });

    try {
      const response = await eligibilityService.getMyEligibleSchemes();

      // The api interceptor unwraps ApiResponse so the shape is already
      //   { success, data: { totalEvaluated, recommendedCount, profileRequired,
      //                      schemes, allSchemes } }
      // We normalise both wrapped and bare cases for safety.
      const body = response?.data || response;
      const data = body?.data || body;

      // ── CRITICAL: use data.schemes (recommended only), never data.allSchemes ──
      if (!Array.isArray(data?.schemes)) {
        throw new Error(
          "The recommendation service returned an unexpected response. Please try again.",
        );
      }

      // Map only the recommended schemes returned by the backend.
      const recommendations = data.schemes
        .map((scheme) => ({
          ...scheme,
          id: eligibilitySchemeId(scheme),
          // Recommended schemes can still be semi-eligible (missing profile
          // details or pending documents). Derive the type from the backend
          // finalStatus instead of assuming every recommendation is eligible.
          eligibilityType:
            scheme.finalStatus === "semi_eligible"
              ? "possible"
              : scheme.finalStatus === "not_evaluated"
                ? "incomplete"
                : "eligible",
          eligibilityStatus:
            scheme.eligibilityStatus ||
            (scheme.finalStatus === "semi_eligible" ? "Semi-Eligible" : "Eligible"),
          // Only pass matchPercentage through when it is a valid finite number.
          matchPercentage:
            typeof scheme.matchPercentage === "number" &&
              Number.isFinite(scheme.matchPercentage) &&
              scheme.matchPercentage >= 0 &&
              scheme.matchPercentage <= 100
              ? scheme.matchPercentage
              : null,
        }))
        .filter((scheme) => scheme.id);

      // ── Counters: use backend values; never derive from allSchemes length ──
      const totalEvaluated = Number.isFinite(Number(data.totalEvaluated))
        ? Number(data.totalEvaluated)
        : 0;
      const recommendedCount = Number.isFinite(Number(data.recommendedCount))
        ? Number(data.recommendedCount)
        : recommendations.length;
      const profileRequired = Number.isFinite(Number(data.profileRequired))
        ? Number(data.profileRequired)
        : 0;

      if (requestId === requestSequence.current) {
        setSchemes(recommendations);
        setCounts({ totalEvaluated, recommendedCount, profileRequired });
      }
    } catch (err) {
      if (requestId === requestSequence.current) {
        console.error("Failed to load recommended schemes:", err);
        setError(err?.message || "Failed to load scheme recommendations.");
      }
    } finally {
      if (requestId === requestSequence.current) {
        setIsLoading(false);
      }
    }
  }, [citizenKey, profileKey]); // Re-fetch when the user or their profile changes.

  useEffect(() => {
    fetchRecommendations();
    return () => {
      // Cancel any in-flight request when the effect re-runs or unmounts.
      requestSequence.current += 1;
    };
  }, [fetchRecommendations]);

  // ── Derived values ────────────────────────────────────────────────────────
  const profileReadiness = useMemo(
    () => getProfileCompletion(citizenProfile),
    [citizenProfile],
  );

  // Categories derived only from recommended schemes.
  const categories = useMemo(
    () => [
      "all",
      ...new Set(schemes.map((s) => s.category).filter(Boolean)),
    ],
    [schemes],
  );

  // Filters and sorting operate only on recommended schemes (never allSchemes).
  const filteredSchemes = useMemo(() => {
    const normalizedSearch = searchQuery.trim().toLowerCase();

    const result = schemes.filter((scheme) => {
      const searchableText = [
        scheme.title,
        scheme.department,
        scheme.ministry,
        scheme.category,
        scheme.description,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      const matchesSearch =
        !normalizedSearch || searchableText.includes(normalizedSearch);
      const matchesCategory =
        categoryFilter === "all" || scheme.category === categoryFilter;

      return matchesSearch && matchesCategory;
    });

    return [...result].sort((a, b) => {
      if (sortBy === "name") {
        return (a.title || "").localeCompare(b.title || "");
      }
      return (b.matchPercentage || 0) - (a.matchPercentage || 0);
    });
  }, [schemes, searchQuery, categoryFilter, sortBy]);

  const hasActiveFilters =
    searchQuery.trim() !== "" || categoryFilter !== "all";

  // ── Handlers ──────────────────────────────────────────────────────────────
  const handleSave = (schemeId) => {
    setSavedSchemes((current) => {
      const updated = current.includes(schemeId)
        ? current.filter((id) => id !== schemeId)
        : [...current, schemeId];
      localStorage.setItem(SAVED_SCHEMES_KEY, JSON.stringify(updated));
      return updated;
    });
  };

  const resetFilters = () => {
    setSearchQuery("");
    setCategoryFilter("all");
    setSortBy("match");
  };

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="mx-auto max-w-[1500px]">
      {/* Header Banner */}
      <section className="overflow-hidden rounded-3xl bg-gradient-to-r from-[#0b3473] via-[#1451a4] to-[#256dcd] p-6 text-white shadow-lg shadow-blue-900/10 sm:p-8">
        <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-blue-50">
          <Sparkles className="h-4 w-4" />
          Dynamic Citizen Eligibility Engine
        </div>

        <h1 className="mt-4 text-3xl font-bold sm:text-4xl">
          Recommended Schemes
        </h1>

        <p className="mt-3 max-w-3xl text-sm leading-7 text-blue-100 sm:text-base">
          These schemes are automatically evaluated by JanSahayak AI against
          your authenticated citizen profile (age, family income, state, social
          category, and occupation).
        </p>
      </section>

      {/* Incomplete profile alert */}
      {profileReadiness < 60 && (
        <section className="mt-5 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <CircleAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
          <div>
            <p className="text-sm font-bold text-amber-900">
              Profile details are partially missing
            </p>
            <p className="mt-1 text-sm leading-6 text-amber-800">
              Schemes with specific age, income, category or occupation criteria
              may require additional profile information. Complete your profile
              to unlock full eligibility evaluation.
            </p>
            <Link
              to="/profile"
              className="mt-2 inline-flex text-sm font-bold text-amber-900 underline"
            >
              Complete Profile Now
            </Link>
          </div>
        </section>
      )}

      {/* Summary Cards — three separate counters from backend values */}
      <section className="mt-6 grid gap-4 sm:grid-cols-3">
        <SummaryCard
          title="Total Evaluated"
          value={isLoading ? "—" : counts.totalEvaluated}
          description="Active government schemes assessed"
          icon={Sparkles}
          iconClass="bg-violet-50 text-violet-700"
        />
        <SummaryCard
          title="Recommended Schemes"
          value={isLoading ? "—" : counts.recommendedCount}
          description="Schemes matching your profile"
          icon={ShieldCheck}
          iconClass="bg-emerald-50 text-emerald-700"
        />
        <SummaryCard
          title="Profile Required"
          value={isLoading ? "—" : counts.profileRequired}
          description="Need more profile data to evaluate"
          icon={CircleAlert}
          iconClass="bg-amber-50 text-amber-700"
        />
      </section>

      {/* Filter and Search Bar */}
      <section className="mt-6 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="grid gap-4 xl:grid-cols-[minmax(260px,1fr)_220px_190px_auto]">
          <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50 px-4 focus-within:border-blue-500 focus-within:ring-4 focus-within:ring-blue-100">
            <Search className="h-4 w-4 shrink-0 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search scheme name, ministry, category..."
              className="w-full bg-transparent px-3 py-3 text-sm text-slate-800 outline-none"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 outline-none focus:border-blue-500"
          >
            {categories.map((category) => (
              <option key={category} value={category}>
                {category === "all" ? "All Categories" : category}
              </option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 outline-none focus:border-blue-500"
          >
            <option value="match">Highest Match %</option>
            <option value="name">Scheme Name A–Z</option>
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

      {/* Schemes Results */}
      <section className="mt-6">
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              Recommended Schemes
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {isLoading
                ? "Evaluating your profile against available schemes…"
                : `${filteredSchemes.length} scheme${filteredSchemes.length !== 1 ? "s" : ""} found`}
            </p>
          </div>

          <div className="inline-flex items-center gap-2 self-start rounded-xl bg-blue-50 px-4 py-2 text-xs font-bold text-blue-700">
            <Filter className="h-4 w-4" />
            Live Eligibility Results
          </div>
        </div>

        {/* Loading skeleton */}
        {isLoading ? (
          <div className="flex min-h-[300px] flex-col items-center justify-center rounded-3xl border border-slate-200 bg-white p-12">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
            <p className="mt-4 text-sm font-semibold text-slate-700">
              Evaluating scheme eligibility against your profile…
            </p>
            <p className="mt-1 text-xs text-slate-400">
              This may take a moment
            </p>
          </div>
        ) : error ? (
          /* Error state */
          <div className="rounded-3xl border border-rose-200 bg-rose-50 p-8 text-center">
            <XCircle className="mx-auto h-10 w-10 text-rose-500" />
            <p className="mt-2 text-sm font-bold text-rose-900">
              Unable to load scheme recommendations
            </p>
            <p className="mt-1 text-xs text-rose-700">{error}</p>
            <button
              onClick={fetchRecommendations}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700"
            >
              <RefreshCcw className="h-3.5 w-3.5" />
              Try Again
            </button>
          </div>
        ) : filteredSchemes.length > 0 ? (
          /* Scheme cards — only recommended schemes */
          <div className="space-y-5">
            {filteredSchemes.map((scheme) => (
              <RecommendedSchemeCard
                key={scheme.id}
                scheme={scheme}
                isSaved={savedSchemes.includes(scheme.id)}
                onSave={handleSave}
              />
            ))}
          </div>
        ) : hasActiveFilters ? (
          /* Filters returned no results (schemes exist but none match the filter) */
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
            <Search className="mx-auto h-12 w-12 text-slate-300" />
            <h2 className="mt-4 text-xl font-bold text-slate-900">
              No results for current filters
            </h2>
            <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-slate-500">
              No recommended schemes match your search or selected filters.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-6 inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-3 text-sm font-bold text-white hover:bg-blue-800"
            >
              <RefreshCcw className="h-4 w-4" />
              Reset Filters
            </button>
          </div>
        ) : (
          /* True empty state — backend returned zero recommended schemes */
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
            <UserRound className="mx-auto h-12 w-12 text-slate-300" />
            <h2 className="mt-4 text-xl font-bold text-slate-900">
              No Matching Schemes Found
            </h2>
            <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-slate-500">
              Currently, no government schemes match your profile. Update your
              personal, education or income details to discover relevant
              schemes.
            </p>
            <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
              <Link
                to="/profile"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-3 text-sm font-bold text-white hover:bg-blue-800"
              >
                Update My Profile
              </Link>
              <button
                type="button"
                onClick={fetchRecommendations}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-5 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50"
              >
                <RefreshCcw className="h-4 w-4" />
                Refresh
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Footer Info Banner */}
      <section className="mt-6 flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
        <p className="text-sm leading-6 text-emerald-800">
          Recommendations and eligibility calculations are executed by the
          deterministic JanSahayak AI engine using official government rules.
          Final application approval remains subject to document verification by
          the administering department.
        </p>
      </section>
    </div>
  );
}

function SummaryCard({ title, value, description, icon: Icon, iconClass }) {
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-slate-500">{title}</p>
          <p className="mt-2 text-3xl font-bold text-slate-900">{value}</p>
        </div>
        <div
          className={`flex h-11 w-11 items-center justify-center rounded-xl ${iconClass}`}
        >
          <Icon className="h-5 w-5" />
        </div>
      </div>
      <p className="mt-3 text-xs leading-5 text-slate-500">{description}</p>
    </article>
  );
}

export default RecommendedSchemesPage;
