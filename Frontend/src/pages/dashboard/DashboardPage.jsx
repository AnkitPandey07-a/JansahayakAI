import {
  ArrowRight,
  Bookmark,
  Bot,
  CheckCircle2,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  UserRoundCheck,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";

import { useAuth } from "../../context/AuthContext";
import eligibilityService from "../../services/eligibilityService";
import schemeService from "../../services/schemeService";
import { getProfileCompletion } from "../../utils/profileCompletion";
import { eligibilityItemText } from "../../utils/eligibilityDisplay";

const SAVED_SCHEMES_KEY = "jansahayak-saved-schemes";

function getSavedCount() {
  try {
    const val = localStorage.getItem(SAVED_SCHEMES_KEY);
    return val ? JSON.parse(val).length : 0;
  } catch {
    return 0;
  }
}

function DashboardPage() {
  const { user } = useAuth();
  const [recommendedSchemes, setRecommendedSchemes] = useState([]);
  const [totalEligible, setTotalEligible] = useState(0);
  const [totalAvailableSchemes, setTotalAvailableSchemes] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [savedCount, setSavedCount] = useState(getSavedCount);
  const [expandedReasons, setExpandedReasons] = useState([]);

  useEffect(() => {
    let isMounted = true;
    const fetchEligibleSchemes = async () => {
      setIsLoading(true);
      try {
        const [schemesResponse, eligibilityResponse] = await Promise.allSettled([
          schemeService.getSchemes(),
          eligibilityService.getMyEligibleSchemes(),
        ]);

        if (isMounted) {
          if (schemesResponse.status === "fulfilled") {
            const schemeData = schemesResponse.value?.data || schemesResponse.value;
            const schemes = Array.isArray(schemeData)
              ? schemeData.filter((scheme) =>
                  scheme?.published !== false &&
                  String(scheme?.status || "Active").toLowerCase() !== "inactive"
                )
              : [];
            setTotalAvailableSchemes(schemes.length);
          } else {
            setTotalAvailableSchemes(0);
          }

          if (eligibilityResponse.status === "rejected") {
            setTotalEligible(0);
            setRecommendedSchemes([]);
            return;
          }

          const data = eligibilityResponse.value?.data || eligibilityResponse.value;
          const eligibleList = Array.isArray(data.eligibleSchemes) ? data.eligibleSchemes : [];
          const incompleteList = Array.isArray(data.incompleteProfileSchemes) ? data.incompleteProfileSchemes : [];
          const ineligibleList = Array.isArray(data.ineligibleSchemes) ? data.ineligibleSchemes : [];

          setTotalEligible(
            typeof data.totalEligible === "number"
              ? data.totalEligible
              : eligibleList.length
          );

          const combined = [
            ...eligibleList.map((s) => ({
              ...s,
              id: s._id || s.id || s.schemeId,
              match: typeof s.matchPercentage === "number"
                ? `${s.matchPercentage}% Match`
                : "Profile Match Not Evaluated",
              matchPercentage: typeof s.matchPercentage === "number" ? s.matchPercentage : null,
              statusClass: "bg-emerald-50 text-emerald-700",
              department: s.ministry || s.department || "Government of India",
              benefit: s.benefits?.[0] || "Benefits shown on official portal",
              deadline: s.deadline || "Check official deadline",
            })),
            ...incompleteList.map((s) => ({
              ...s,
              id: s._id || s.id || s.schemeId,
              match: typeof s.matchPercentage === "number"
                ? `${s.matchPercentage}% Profile Match`
                : "Profile Information Required",
              matchPercentage: typeof s.matchPercentage === "number" ? s.matchPercentage : null,
              statusClass: "bg-amber-50 text-amber-700",
              department: s.ministry || s.department || "Government of India",
              benefit: s.benefits?.[0] || "Benefits shown on official portal",
              deadline: "Profile Required",
            })),
            ...ineligibleList
              .filter((s) => {
                const match = typeof s.matchPercentage === "number" ? s.matchPercentage : 0;
                const matchedCriteria = Array.isArray(s.matchedCriteria)
                  ? s.matchedCriteria
                  : (Array.isArray(s.eligibleCriteria) ? s.eligibleCriteria : []);
                return match > 0 || matchedCriteria.length > 0;
              })
              .map((s) => ({
                ...s,
                id: s._id || s.id || s.schemeId,
                match: typeof s.matchPercentage === "number"
                  ? `${s.matchPercentage}% Profile Match`
                  : "Partial Profile Match",
                matchPercentage: typeof s.matchPercentage === "number" ? s.matchPercentage : null,
                statusClass: "bg-rose-50 text-rose-700",
                department: s.ministry || s.department || "Government of India",
                benefit: s.benefits?.[0] || "Benefits shown on official portal",
                deadline: "Not Fully Eligible",
              })),
          ]
            .filter((scheme) => scheme.id)
            .filter((scheme, index, schemes) =>
              schemes.findIndex((item) => item.id === scheme.id) === index
            )
            .sort((first, second) =>
              (second.matchPercentage || 0) - (first.matchPercentage || 0)
            );

          setRecommendedSchemes(combined.slice(0, 5));
        }
      } catch (err) {
        console.warn("Could not fetch dashboard eligible schemes:", err?.message);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    fetchEligibleSchemes();
    return () => {
      isMounted = false;
    };
  }, [user]);

  const profileCompletion = useMemo(() => {
    return getProfileCompletion(user);
  }, [user]);

  const summaryCards = [
    {
      title: "Available Schemes",
      value: String(totalAvailableSchemes),
      description: "Active schemes published by the government",
      icon: Sparkles,
      iconClass: "bg-violet-50 text-violet-700",
      link: "/schemes",
      linkLabel: "Browse Schemes",
    },
    {
      title: "Profile Completion",
      value: `${profileCompletion}%`,
      description: "Complete your profile for precise scheme eligibility",
      icon: UserRoundCheck,
      iconClass: "bg-blue-50 text-blue-700",
      progress: profileCompletion,
      link: "/profile",
      linkLabel: "Update Profile",
    },
    {
      title: "Eligible Schemes",
      value: String(totalEligible),
      description: "Government schemes matched with your profile",
      icon: CheckCircle2,
      iconClass: "bg-emerald-50 text-emerald-700",
      link: "/recommended-schemes",
      linkLabel: "View Eligible Schemes",
    },
    {
      title: "Saved Schemes",
      value: String(savedCount),
      description: "Schemes bookmarked for later review",
      icon: Bookmark,
      iconClass: "bg-violet-50 text-violet-700",
      link: "/saved-schemes",
      linkLabel: "View Saved",
    },
  ];

  const handleToggleSave = (schemeId) => {
    try {
      const stored = localStorage.getItem(SAVED_SCHEMES_KEY);
      const list = stored ? JSON.parse(stored) : [];
      const updated = list.includes(schemeId)
        ? list.filter((id) => id !== schemeId)
        : [...list, schemeId];
      localStorage.setItem(SAVED_SCHEMES_KEY, JSON.stringify(updated));
      setSavedCount(updated.length);
    } catch (e) {
      console.warn("Could not save scheme:", e);
    }
  };

  return (
    <div className="mx-auto max-w-[1500px]">
      {/* Hero Welcome Banner */}
      <section className="overflow-hidden rounded-3xl bg-gradient-to-r from-[#123f91] via-[#1754b3] to-[#2471d8] p-6 text-white shadow-lg shadow-blue-900/10 sm:p-8">
        <div className="grid gap-8 xl:grid-cols-[1fr_360px] xl:items-center">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-blue-50">
              <ShieldCheck className="h-4 w-4" />
              Verified citizen assistance platform
            </div>

            <h1 className="mt-5 max-w-3xl text-3xl font-bold leading-tight sm:text-4xl">
              Welcome, {user?.fullName || "Citizen"}
            </h1>

            <p className="mt-3 max-w-2xl text-sm leading-6 text-blue-100 sm:text-base">
              Explore government schemes evaluated dynamically against your profile. Check eligibility, required documents, and receive grounded guidance from JanSahayak AI.
            </p>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <Link
                to="/chat"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-blue-700 transition hover:bg-blue-50"
              >
                <Bot className="h-5 w-5" />
                Ask JanSahayak AI
              </Link>

              <Link
                to="/recommended-schemes"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/30 bg-white/10 px-5 py-3 text-sm font-bold text-white transition hover:bg-white/20"
              >
                <Sparkles className="h-5 w-5" />
                View My Schemes
              </Link>
            </div>
          </div>

          <div className="rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-blue-700">
                <Bot className="h-7 w-7" />
              </div>

              <div>
                <p className="text-sm font-bold">JanSahayak AI Assistant</p>
                <p className="mt-0.5 text-xs text-blue-100">
                  Ready to answer your questions
                </p>
              </div>
            </div>

            <p className="mt-4 text-sm leading-6 text-blue-50">
              Ask questions in simple Hindi or English about schemes, documents, eligibility and application procedures.
            </p>

            <Link
              to="/chat"
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-white/15 px-4 py-3 text-sm font-bold text-white transition hover:bg-white/25"
            >
              <MessageCircle className="h-5 w-5" />
              Start Conversation
            </Link>
          </div>
        </div>
      </section>

      {/* Summary KPI Cards */}
      <section className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {summaryCards.map(
          ({
            title,
            value,
            description,
            icon: Icon,
            iconClass,
            progress,
            link,
            linkLabel,
          }) => (
            <article
              key={title}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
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

              <p className="mt-3 min-h-10 text-xs leading-5 text-slate-500">
                {description}
              </p>

              {typeof progress === "number" && (
                <div className="mt-4">
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-blue-600 transition-all duration-300"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>
              )}

              <Link
                to={link}
                className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-blue-700 hover:underline"
              >
                {linkLabel}
                <ChevronRight className="h-4 w-4" />
              </Link>
            </article>
          ),
        )}
      </section>

      {/* Recommended Schemes & Quick Help */}
      <div className="mt-6 grid gap-6 2xl:grid-cols-[minmax(0,1fr)_390px]">
        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-blue-700" />
                <h2 className="text-xl font-bold text-slate-900">
                  Recommended for you
                </h2>
              </div>

              <p className="mt-1 text-sm text-slate-500">
                Personalized schemes evaluated deterministically against your saved profile
              </p>
            </div>

            <Link
              to="/recommended-schemes"
              className="inline-flex items-center gap-1 text-sm font-bold text-blue-700 hover:underline"
            >
              View all recommendations
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-6 space-y-4">
            {isLoading ? (
              <div className="flex min-h-[220px] flex-col items-center justify-center rounded-2xl border border-slate-100 bg-slate-50/50 p-8">
                <div className="h-7 w-7 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
                <p className="mt-3 text-xs font-semibold text-slate-600">
                  Calculating eligibility against active schemes...
                </p>
              </div>
            ) : recommendedSchemes.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
                <Sparkles className="mx-auto h-8 w-8 text-slate-300" />
                <p className="mt-2 font-semibold text-slate-700">No matched schemes yet</p>
                <p className="mt-1 text-xs text-slate-400">Complete your profile to unlock personalized scheme recommendations.</p>
                <Link
                  to="/profile"
                  className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2 text-xs font-bold text-white hover:bg-blue-800"
                >
                  <UserRoundCheck className="h-3.5 w-3.5" />
                  Complete Profile
                </Link>
              </div>
            ) : (
              recommendedSchemes.map((scheme) => (
                <article
                  key={scheme.id}
                  className="rounded-2xl border border-slate-200 p-5 transition hover:border-blue-300 hover:shadow-sm"
                >
                  <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full px-3 py-1 text-[11px] font-bold ${scheme.statusClass}`}
                        >
                          {scheme.match}
                        </span>

                        <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-600">
                          {scheme.category}
                        </span>
                      </div>

                      <h3 className="mt-3 text-lg font-bold text-slate-900">
                        {scheme.title}
                      </h3>

                      <p className="mt-1 text-xs font-semibold text-blue-700">
                        {scheme.department}
                      </p>

                      <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-500">
                        {scheme.description}
                      </p>

                      <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-xs">
                        <span className="font-semibold text-emerald-700">
                          {scheme.benefit}
                        </span>

                        <span className="font-semibold text-slate-500">
                          {scheme.deadline}
                        </span>
                      </div>

                       <button
                         type="button"
                         onClick={() =>
                           setExpandedReasons((current) =>
                             current.includes(scheme.id)
                               ? current.filter((id) => id !== scheme.id)
                               : [...current, scheme.id]
                           )
                         }
                         className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-blue-700 hover:underline"
                       >
                         Why is this recommended?
                         {expandedReasons.includes(scheme.id) ? (
                           <ChevronUp className="h-4 w-4" />
                         ) : (
                           <ChevronDown className="h-4 w-4" />
                         )}
                       </button>

                       {expandedReasons.includes(scheme.id) && (
                         <div className="mt-3 rounded-xl border border-blue-100 bg-blue-50 p-4">
                           <p className="text-xs font-bold text-blue-900">
                             Profile matching evaluation
                           </p>
                           <ul className="mt-2 space-y-1.5 text-xs leading-5 text-blue-800">
                             {(() => {
                               const items = [
                                 ...(Array.isArray(scheme.matchedCriteria) ? scheme.matchedCriteria : []),
                                 ...(Array.isArray(scheme.eligibleCriteria) ? scheme.eligibleCriteria : []),
                                 ...(Array.isArray(scheme.reasons) ? scheme.reasons : []),
                               ].filter((item, index, all) =>
                                 all.findIndex((candidate) =>
                                   eligibilityItemText(candidate) === eligibilityItemText(item)
                                 ) === index
                               );

                               if (items.length === 0) {
                                 return (
                                   <li>
                                     {typeof scheme.matchPercentage === "number"
                                       ? `${scheme.matchPercentage}% of your profile criteria match this scheme.`
                                       : "This scheme was found relevant to the profile information available."}
                                   </li>
                                 );
                               }

                               return items.map((item, index) => (
                                 <li key={`${eligibilityItemText(item)}-${index}`}>
                                   {eligibilityItemText(item)}
                                 </li>
                               ));
                             })()}
                           </ul>
                         </div>
                       )}
                    </div>

                    <div className="flex shrink-0 flex-col gap-2 sm:flex-row lg:flex-col">
                      <button
                        type="button"
                        onClick={() => handleToggleSave(scheme.id)}
                        className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
                      >
                        <Bookmark className="h-4 w-4" />
                        Save
                      </button>

                      <Link
                        to={`/schemes/${scheme.id}`}
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-blue-800"
                      >
                        View Details
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                    </div>
                  </div>
                </article>
              ))
            )}
          </div>
        </section>

        <aside className="space-y-6">
          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Citizen Services
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Quick access to assistance tools
                </p>
              </div>

              <Sparkles className="h-5 w-5 text-blue-700" />
            </div>

            <div className="mt-5 space-y-3">
              <Link
                to="/profile"
                className="flex items-start gap-3 rounded-xl border border-slate-100 p-3 hover:bg-slate-50 transition"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                  <UserRoundCheck className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-slate-800">
                    Update Profile Details
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Keep income, category, and state details current
                  </p>
                </div>
              </Link>
            </div>
          </section>

          <section className="rounded-3xl bg-gradient-to-br from-[#062d63] to-[#0a4f9f] p-5 text-white shadow-sm">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10">
                <Bot className="h-6 w-6" />
              </div>

              <div>
                <h2 className="text-lg font-bold">Need quick help?</h2>
                <p className="mt-0.5 text-xs text-blue-100">
                  Ask JanSahayak AI
                </p>
              </div>
            </div>

            <p className="mt-3 text-xs leading-5 text-blue-100">
              Get grounded answers regarding required documents, benefits, and how to apply for state and central schemes.
            </p>

            <Link
              to="/chat"
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-blue-900 transition hover:bg-blue-50"
            >
              <Bot className="h-4 w-4" />
              Chat with Assistant
            </Link>
          </section>
        </aside>
      </div>
    </div>
  );
}

export default DashboardPage;
