import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  LoaderCircle,
  RefreshCw,
  Search,
  Sparkles,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import SchemeCard from "../../components/schemes/SchemeCard";
import schemeService from "../../services/schemeService";
import eligibilityService from "../../services/eligibilityService";
import { eligibilitySchemeId } from "../../utils/eligibilityDisplay";

const SAVED_SCHEMES_KEY = "jansahayak-saved-schemes";

function getSavedSchemeIds() {
  try {
    const stored = localStorage.getItem(SAVED_SCHEMES_KEY);

    if (!stored) {
      return [];
    }

    const parsed = JSON.parse(stored);

    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.error("Failed to load saved schemes:", error);
    return [];
  }
}

function SchemesPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState("recommended");
  const [allSchemes, setAllSchemes] = useState([]);
  const [loadingSchemes, setLoadingSchemes] = useState(true);
  const [error, setError] = useState(null);

  const [savedSchemes, setSavedSchemes] = useState(getSavedSchemeIds);
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  const fetchBackendSchemes = async () => {
    setLoadingSchemes(true);
    setError(null);
    try {
      // Fetch schemes and eligibility results in parallel
      const [schemesRes, eligibilityRes] = await Promise.allSettled([
        schemeService.getSchemes(),
        eligibilityService.getMyEligibleSchemes(),
      ]);

      // Build a map of schemeId → { matchPercentage, eligibilityStatus }
      const eligibilityMap = new Map();
      if (eligibilityRes.status === "fulfilled") {
        const ed = eligibilityRes.value?.data || eligibilityRes.value;
        const allEvaluated = [
          ...(ed?.eligibleSchemes || []),
          ...(ed?.semiEligibleSchemes || ed?.incompleteProfileSchemes || []),
          ...(ed?.ineligibleSchemes || []),
          ...(ed?.notEvaluatedSchemes || []),
        ];
        allEvaluated.forEach((s) => {
          const sid = eligibilitySchemeId(s);
          if (!sid) return;
          const notEvaluated = s.notEvaluated === true;
          eligibilityMap.set(sid, {
            // Not-evaluated schemes have no applicable criteria — show no
            // percentage rather than a misleading 0% or 100%.
            matchPercentage: notEvaluated ? null : s.matchPercentage,
            eligibilityStatus: s.eligibilityStatus,
          });
        });
      }
      // eligibility fetch failure (e.g. unauthenticated) is silently ignored

      if (schemesRes.status === "rejected") {
        throw schemesRes.reason;
      }

      const data = schemesRes.value?.data || schemesRes.value;
      if (Array.isArray(data)) {
        const mapped = data.map((s) => {
          const sid = String(s._id || s.id || "");
          const evalData = eligibilityMap.get(sid);
          return {
            id: sid,
            title: s.title || "Untitled Scheme",
            department: s.ministry || s.department || "Government Department",
            description: s.description || "",
            category: s.category || "General",
            state: (s.eligibility?.states?.length > 0 && !s.eligibility.states.includes("Any"))
              ? s.eligibility.states[0]
              : "All India",
            benefit: Array.isArray(s.benefits) && s.benefits.length > 0 ? s.benefits[0] : "Check official portal",
            deadline: s.deadline || "Ongoing",
            featured: s.featured || false,
            // null means "not evaluated" — distinct from a real 0%
            matchPercentage: evalData ? evalData.matchPercentage : null,
            eligibilityStatus: evalData ? evalData.eligibilityStatus : null,
            ...s,
          };
        });
        setAllSchemes(mapped);
      } else {
        setAllSchemes([]);
      }
    } catch (err) {
      setError(err?.message || "Failed to load schemes from server.");
      setAllSchemes([]);
    } finally {
      setLoadingSchemes(false);
    }
  };

  useEffect(() => {
    fetchBackendSchemes();
  }, []);

  const handleSaveScheme = (schemeId) => {
    setSavedSchemes((current) => {
      const updatedIds = current.includes(schemeId)
        ? current.filter((id) => id !== schemeId)
        : [...current, schemeId];

      try {
        localStorage.setItem(
          SAVED_SCHEMES_KEY,
          JSON.stringify(updatedIds),
        );
      } catch (error) {
        console.error("Failed to save schemes:", error);
      }

      return updatedIds;
    });
  };

  const filteredSchemes = useMemo(() => {
    const normalizedSearch = searchQuery.trim().toLowerCase();

    const result = allSchemes.filter((scheme) => {
      const matchesSearch =
        !normalizedSearch ||
        (scheme.title && scheme.title.toLowerCase().includes(normalizedSearch)) ||
        (scheme.department && scheme.department.toLowerCase().includes(normalizedSearch)) ||
        (scheme.description && scheme.description.toLowerCase().includes(normalizedSearch)) ||
        (scheme.category && scheme.category.toLowerCase().includes(normalizedSearch));

      return (
        matchesSearch
      );
    });

    return [...result].sort((first, second) => {
      if (sortBy === "match") {
        return (second.matchPercentage || 0) - (first.matchPercentage || 0);
      }

      if (sortBy === "name") {
        return (first.title || "").localeCompare(second.title || "");
      }

      if (sortBy === "deadline") {
        return (first.deadline || "").localeCompare(second.deadline || "");
      }

      return Number(Boolean(second.featured)) - Number(Boolean(first.featured));
    });
  }, [allSchemes, searchQuery, sortBy]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, sortBy]);

  const paginatedSchemes = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize;
    return filteredSchemes.slice(startIndex, startIndex + pageSize);
  }, [currentPage, filteredSchemes]);

  const totalPages = Math.ceil(filteredSchemes.length / pageSize);

  return (
    <div className="mx-auto max-w-[1500px]">
      <section className="overflow-hidden rounded-3xl bg-gradient-to-r from-[#0d3979] to-[#1763bd] px-6 py-8 text-white shadow-lg shadow-blue-900/10 sm:px-8">
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-blue-50">
            <Sparkles className="h-4 w-4" />
            Government scheme discovery
          </div>

          <h1 className="mt-4 text-3xl font-bold sm:text-4xl">
            Explore Government Schemes
          </h1>

          <p className="mt-3 text-sm leading-6 text-blue-100 sm:text-base">
            Search central and state schemes, check your eligibility and find
            benefits matched with your citizen profile.
          </p>
        </div>

        <div className="mt-6 flex max-w-4xl items-center rounded-2xl bg-white p-2 shadow-lg">
          <Search className="ml-3 h-5 w-5 shrink-0 text-slate-400" />

          <input
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Search by scheme name, category or department..."
            className="w-full bg-transparent px-3 py-3 text-sm text-slate-800 outline-none placeholder:text-slate-400"
          />

          <button
            type="button"
            className="hidden rounded-xl bg-blue-700 px-6 py-3 text-sm font-bold text-white hover:bg-blue-800 sm:block"
          >
            Search
          </button>
        </div>
      </section>

      <section className="mt-6">
        <div>
          <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-bold text-slate-900">
                {filteredSchemes.length} schemes found
              </p>

              <p className="mt-1 text-xs text-slate-500">
                Results based on your search
              </p>
            </div>

            <div className="flex items-center gap-3">
              <select
                value={sortBy}
                onChange={(event) => setSortBy(event.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 outline-none focus:border-blue-500"
              >
                <option value="recommended">
                  Recommended First
                </option>

                <option value="match">
                  Highest Match
                </option>

                <option value="name">
                  Name A–Z
                </option>

                <option value="deadline">
                  Deadline
                </option>
              </select>
            </div>
          </div>

          <div className="mt-5 space-y-5">
            {loadingSchemes ? (
              <div className="rounded-3xl border border-slate-200 bg-white px-6 py-16 text-center shadow-sm">
                <LoaderCircle className="mx-auto h-10 w-10 animate-spin text-blue-700" />
                <h2 className="mt-4 text-lg font-bold text-slate-900">
                  Loading schemes from server...
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Fetching real-time government scheme data from JanSahayak API.
                </p>
              </div>
            ) : error ? (
              <div className="rounded-3xl border border-red-200 bg-red-50/50 px-6 py-16 text-center">
                <AlertCircle className="mx-auto h-12 w-12 text-red-500" />
                <h2 className="mt-4 text-xl font-bold text-red-900">
                  Failed to load schemes
                </h2>
                <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-red-600">
                  {error}
                </p>
                <button
                  type="button"
                  onClick={fetchBackendSchemes}
                  className="mt-5 inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-3 text-sm font-bold text-white hover:bg-red-700"
                >
                  <RefreshCw className="h-4 w-4" />
                  Try Again
                </button>
              </div>
            ) : paginatedSchemes.length > 0 ? (
              paginatedSchemes.map((scheme) => (
                <SchemeCard
                  key={scheme.id}
                  scheme={scheme}
                  isSaved={savedSchemes.includes(scheme.id)}
                  onSave={handleSaveScheme}
                />
              ))
            ) : (
              <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
                <Search className="mx-auto h-12 w-12 text-slate-300" />

                <h2 className="mt-4 text-xl font-bold text-slate-900">
                  {allSchemes.length === 0
                    ? "No schemes available"
                    : "No schemes found"}
                </h2>

                <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-500">
                  {allSchemes.length === 0
                    ? "There are currently no government schemes listed in the backend system."
                    : "Try changing your search keyword."}
                </p>

                {allSchemes.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                    }}
                    className="mt-5 rounded-xl bg-blue-700 px-5 py-3 text-sm font-bold text-white hover:bg-blue-800"
                  >
                    Reset Search
                  </button>
                )}
              </div>
            )}
          </div>

          {!loadingSchemes && !error && filteredSchemes.length > 0 && (
            <div className="mt-6 flex flex-col items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row">
              <p className="text-xs text-slate-500">
                Showing {(currentPage - 1) * pageSize + 1}–
                {Math.min(currentPage * pageSize, filteredSchemes.length)} of{" "}
                {filteredSchemes.length} schemes
              </p>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
                  disabled={currentPage === 1}
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-400 disabled:opacity-50"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>

                {Array.from({ length: totalPages }, (_, index) => index + 1).map((page) => (
                  <button
                    key={page}
                    type="button"
                    onClick={() => setCurrentPage(page)}
                    className={`flex h-9 w-9 items-center justify-center rounded-lg text-sm font-bold ${page === currentPage
                        ? "bg-blue-700 text-white"
                        : "border border-slate-200 text-slate-600 hover:bg-slate-50"
                      }`}
                  >
                    {page}
                  </button>
                ))}

                <button
                  type="button"
                  onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))}
                  disabled={currentPage === totalPages}
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

export default SchemesPage;