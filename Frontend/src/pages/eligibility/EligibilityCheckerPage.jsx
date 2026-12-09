import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  BriefcaseBusiness,
  CheckCircle2,
  ChevronRight,
  CircleAlert,
  GraduationCap,
  IndianRupee,
  LoaderCircle,
  MapPin,
  RefreshCcw,
  ShieldCheck,
  Sparkles,
  UserRound,
  UsersRound,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router";

import eligibilityService from "../../services/eligibilityService";
import { useAuth } from "../../context/AuthContext";
import { mapSchemesForDisplay } from "../../utils/eligibilityResults";
import {
  eligibilityItemKey,
  eligibilityItemText,
  eligibilityStatusVariant,
} from "../../utils/eligibilityDisplay";
import { getProfileCompletion } from "../../utils/profileCompletion";

const formSections = [
  {
    title: "Personal Information",
    description: "Basic information saved during registration",
    icon: UserRound,
  },
  {
    title: "Education & Occupation",
    description: "Information used for student and employment schemes",
    icon: GraduationCap,
  },
  {
    title: "Income & Family",
    description: "Financial details used for benefit eligibility",
    icon: IndianRupee,
  },
];

function EligibilityCheckerPage() {
  const { user } = useAuth();
  const citizenProfile = user?.profile;

  const [formData, setFormData] = useState(() => ({
    state: citizenProfile?.state || "",
    district: citizenProfile?.district || "",
    age: citizenProfile?.dateOfBirth
      ? String(
        Math.max(
          0,
          new Date().getFullYear() - new Date(citizenProfile.dateOfBirth).getFullYear()
        )
      )
      : "",
    gender: citizenProfile?.gender || "",
    category: citizenProfile?.socialCategory || "",
    occupation: citizenProfile?.occupation || "",
    education: citizenProfile?.education || "",
    annualIncome: citizenProfile?.annualIncome !== null && citizenProfile?.annualIncome !== undefined
      ? String(citizenProfile.annualIncome)
      : "",
    disability: citizenProfile?.hasDisability === true
      ? "Yes"
      : citizenProfile?.hasDisability === false
        ? "No"
        : "",
    maritalStatus: citizenProfile?.maritalStatus || "",
    familyMembers: citizenProfile?.familyMembers ? String(citizenProfile.familyMembers) : "",
  }));

  const [currentStep, setCurrentStep] = useState(1);
  const [isChecking, setIsChecking] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [matchedSchemes, setMatchedSchemes] = useState([]);
  const [checkError, setCheckError] = useState(null);

  const profileCompletion = useMemo(() => {
    return getProfileCompletion(user);
  }, [user]);

  const handleChange = (event) => {
    const { name, value } = event.target;

    setFormData((current) => ({
      ...current,
      [name]: value,
    }));
  };

  const handleNext = () => {
    setCurrentStep((current) => Math.min(current + 1, 3));
  };

  const handlePrevious = () => {
    setCurrentStep((current) => Math.max(current - 1, 1));
  };

  const handleCheckEligibility = async () => {
    setIsChecking(true);
    setShowResults(false);
    setCheckError(null);

    try {
      const response = await eligibilityService.getMyEligibleSchemes();
      const resData = response?.data || response;

      const mapped = mapSchemesForDisplay(resData);

      if (mapped.length > 0) {
        setMatchedSchemes(mapped);
      } else {
        setMatchedSchemes([]);
        setCheckError(
          resData?.recommendationMessage ||
          "No active schemes are currently available to evaluate against your profile."
        );
      }
    } catch (err) {
      console.warn("Backend eligibility check error:", err?.message);
      setMatchedSchemes([]);
      setCheckError(
        err?.response?.data?.message ||
        err?.message ||
        "Unable to check eligibility right now. Please try again."
      );
    } finally {
      setIsChecking(false);
      setShowResults(true);
    }
  };

  const handleReset = () => {
    setCurrentStep(1);
    setShowResults(false);
  };

  return (
    <div className="mx-auto max-w-[1450px]">
      <section className="overflow-hidden rounded-3xl bg-gradient-to-r from-[#0c3777] via-[#1350a4] to-[#1d69cb] p-6 text-white shadow-lg shadow-blue-900/10 sm:p-8">
        <div className="grid gap-7 xl:grid-cols-[minmax(0,1fr)_330px] xl:items-center">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-blue-50">
              <ShieldCheck className="h-4 w-4" />
              Profile-based scheme matching
            </div>

            <h1 className="mt-4 text-3xl font-bold sm:text-4xl">
              Check Your Scheme Eligibility
            </h1>

            <p className="mt-3 max-w-3xl text-sm leading-7 text-blue-100 sm:text-base">
              Confirm your profile details and discover government schemes that
              match your age, location, education, occupation and family
              income.
            </p>
          </div>

          <div className="rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-bold">Profile readiness</p>
                <p className="mt-1 text-xs text-blue-100">
                  Details available for matching
                </p>
              </div>

              <span className="text-2xl font-bold">
                {profileCompletion}%
              </span>
            </div>

            <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/20">
              <div
                className="h-full rounded-full bg-emerald-400 transition-all"
                style={{ width: `${profileCompletion}%` }}
              />
            </div>

            <p className="mt-3 text-xs leading-5 text-blue-100">
              Your registration details have been pre-filled. Review them
              before checking eligibility.
            </p>
          </div>
        </div>
      </section>

      <section className="mt-6 grid gap-4 md:grid-cols-3">
        {formSections.map(({ title, description, icon: Icon }, index) => {
          const stepNumber = index + 1;
          const isActive = currentStep === stepNumber;
          const isCompleted = currentStep > stepNumber || showResults;

          return (
            <button
              key={title}
              type="button"
              onClick={() => setCurrentStep(stepNumber)}
              className={`rounded-2xl border p-4 text-left shadow-sm transition ${isActive
                ? "border-blue-500 bg-blue-50"
                : "border-slate-200 bg-white hover:border-blue-300"
                }`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${isActive
                    ? "bg-blue-700 text-white"
                    : isCompleted
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-slate-100 text-slate-500"
                    }`}
                >
                  {isCompleted && !isActive ? (
                    <CheckCircle2 className="h-5 w-5" />
                  ) : (
                    <Icon className="h-5 w-5" />
                  )}
                </div>

                <div>
                  <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
                    Step {stepNumber}
                  </p>

                  <h2 className="mt-1 text-sm font-bold text-slate-900">
                    {title}
                  </h2>

                  <p className="mt-1 text-xs leading-5 text-slate-500">
                    {description}
                  </p>
                </div>
              </div>
            </button>
          );
        })}
      </section>

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <main className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          {currentStep === 1 && (
            <section>
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                  <UserRound className="h-5 w-5" />
                </div>

                <div>
                  <h2 className="text-xl font-bold text-slate-900">
                    Personal Information
                  </h2>

                  <p className="mt-1 text-sm text-slate-500">
                    Review your personal and residential details.
                  </p>
                </div>
              </div>

              <div className="mt-7 grid gap-5 md:grid-cols-2">
                <FormField label="State">
                  <select
                    name="state"
                    value={formData.state}
                    onChange={handleChange}
                    className="form-control"
                  >
                    <option>Uttar Pradesh</option>
                    <option>Delhi</option>
                    <option>Punjab</option>
                    <option>Haryana</option>
                    <option>Rajasthan</option>
                    <option>Bihar</option>
                  </select>
                </FormField>

                <FormField label="District">
                  <input
                    type="text"
                    name="district"
                    value={formData.district}
                    onChange={handleChange}
                    className="form-control"
                    placeholder="Enter district"
                  />
                </FormField>

                <FormField label="Age">
                  <input
                    type="number"
                    name="age"
                    min="1"
                    max="120"
                    value={formData.age}
                    onChange={handleChange}
                    className="form-control"
                  />
                </FormField>

                <FormField label="Gender">
                  <select
                    name="gender"
                    value={formData.gender}
                    onChange={handleChange}
                    className="form-control"
                  >
                    <option>Male</option>
                    <option>Female</option>
                    <option>Other</option>
                    <option>Prefer not to say</option>
                  </select>
                </FormField>

                <FormField label="Social Category">
                  <select
                    name="category"
                    value={formData.category}
                    onChange={handleChange}
                    className="form-control"
                  >
                    <option>General</option>
                    <option>OBC</option>
                    <option>SC</option>
                    <option>ST</option>
                    <option>EWS</option>
                  </select>
                </FormField>

                <FormField label="Marital Status">
                  <select
                    name="maritalStatus"
                    value={formData.maritalStatus}
                    onChange={handleChange}
                    className="form-control"
                  >
                    <option>Unmarried</option>
                    <option>Married</option>
                    <option>Widowed</option>
                    <option>Divorced</option>
                  </select>
                </FormField>

                <FormField label="Person with Disability">
                  <select
                    name="disability"
                    value={formData.disability}
                    onChange={handleChange}
                    className="form-control"
                  >
                    <option>No</option>
                    <option>Yes</option>
                  </select>
                </FormField>
              </div>
            </section>
          )}

          {currentStep === 2 && (
            <section>
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-700">
                  <GraduationCap className="h-5 w-5" />
                </div>

                <div>
                  <h2 className="text-xl font-bold text-slate-900">
                    Education & Occupation
                  </h2>

                  <p className="mt-1 text-sm text-slate-500">
                    These details help identify student, skill and employment
                    schemes.
                  </p>
                </div>
              </div>

              <div className="mt-7 grid gap-5 md:grid-cols-2">
                <FormField label="Current Occupation">
                  <select
                    name="occupation"
                    value={formData.occupation}
                    onChange={handleChange}
                    className="form-control"
                  >
                    <option>Student</option>
                    <option>Employed</option>
                    <option>Self Employed</option>
                    <option>Unemployed</option>
                    <option>Farmer</option>
                    <option>Daily Wage Worker</option>
                    <option>Homemaker</option>
                    <option>Retired</option>
                  </select>
                </FormField>

                <FormField label="Highest Education">
                  <select
                    name="education"
                    value={formData.education}
                    onChange={handleChange}
                    className="form-control"
                  >
                    <option>Below Class 10</option>
                    <option>Class 10</option>
                    <option>Class 12</option>
                    <option>Diploma</option>
                    <option>Undergraduate</option>
                    <option>Postgraduate</option>
                    <option>Doctorate</option>
                  </select>
                </FormField>
              </div>

              <div className="mt-6 rounded-2xl border border-blue-100 bg-blue-50 p-5">
                <div className="flex items-start gap-3">
                  <BriefcaseBusiness className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" />

                  <div>
                    <h3 className="text-sm font-bold text-blue-900">
                      Why is this information required?
                    </h3>

                    <p className="mt-2 text-sm leading-6 text-blue-700">
                      Education and occupation details help JanSahayak identify
                      scholarships, skill-development programmes, employment
                      support and livelihood schemes.
                    </p>
                  </div>
                </div>
              </div>
            </section>
          )}

          {currentStep === 3 && (
            <section>
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                  <IndianRupee className="h-5 w-5" />
                </div>

                <div>
                  <h2 className="text-xl font-bold text-slate-900">
                    Income & Family Information
                  </h2>

                  <p className="mt-1 text-sm text-slate-500">
                    Financial information is used to check income-based scheme
                    limits.
                  </p>
                </div>
              </div>

              <div className="mt-7 grid gap-5 md:grid-cols-2">
                <FormField label="Annual Family Income">
                  <div className="relative">
                    <IndianRupee className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />

                    <input
                      type="number"
                      name="annualIncome"
                      min="0"
                      value={formData.annualIncome}
                      onChange={handleChange}
                      className="form-control pl-10"
                      placeholder="Enter annual income"
                    />
                  </div>
                </FormField>

                <FormField label="Number of Family Members">
                  <input
                    type="number"
                    name="familyMembers"
                    min="1"
                    max="30"
                    value={formData.familyMembers}
                    onChange={handleChange}
                    className="form-control"
                  />
                </FormField>
              </div>

              <div className="mt-6 flex items-start gap-3 rounded-2xl border border-emerald-100 bg-emerald-50 p-5">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />

                <div>
                  <h3 className="text-sm font-bold text-emerald-900">
                    Your information remains private
                  </h3>

                  <p className="mt-2 text-sm leading-6 text-emerald-700">
                    These details are used only for eligibility matching. Final
                    eligibility is verified by the respective government
                    department.
                  </p>
                </div>
              </div>
            </section>
          )}

          <div className="mt-8 flex flex-col-reverse gap-3 border-t border-slate-200 pt-6 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              onClick={handlePrevious}
              disabled={currentStep === 1}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-5 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ArrowLeft className="h-4 w-4" />
              Previous
            </button>

            {currentStep < 3 ? (
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-6 py-3 text-sm font-bold text-white transition hover:bg-blue-800"
              >
                Save and Continue
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleCheckEligibility}
                disabled={isChecking}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-6 py-3 text-sm font-bold text-white transition hover:bg-blue-800 disabled:cursor-wait disabled:opacity-70"
              >
                {isChecking ? (
                  <>
                    <LoaderCircle className="h-5 w-5 animate-spin" />
                    Checking Eligibility
                  </>
                ) : (
                  <>
                    <Sparkles className="h-5 w-5" />
                    Check My Eligibility
                  </>
                )}
              </button>
            )}
          </div>
        </main>

        <aside className="space-y-6">
          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-bold text-slate-900">
              Your profile summary
            </h2>

            <p className="mt-1 text-xs leading-5 text-slate-500">
              Information currently being used for matching
            </p>

            <div className="mt-5 space-y-3">
              <SummaryItem
                icon={MapPin}
                label="Location"
                value={`${formData.district}, ${formData.state}`}
              />

              <SummaryItem
                icon={UserRound}
                label="Personal"
                value={`${formData.age} years, ${formData.gender}`}
              />

              <SummaryItem
                icon={GraduationCap}
                label="Education"
                value={formData.education}
              />

              <SummaryItem
                icon={BriefcaseBusiness}
                label="Occupation"
                value={formData.occupation}
              />

              <SummaryItem
                icon={IndianRupee}
                label="Annual Income"
                value={`₹${Number(
                  formData.annualIncome || 0,
                ).toLocaleString("en-IN")}`}
              />

              <SummaryItem
                icon={UsersRound}
                label="Family Members"
                value={formData.familyMembers}
              />
            </div>

            <button
              type="button"
              onClick={handleReset}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
            >
              <RefreshCcw className="h-4 w-4" />
              Reset Details
            </button>
          </section>

          <section className="rounded-3xl bg-gradient-to-br from-[#062d63] to-[#0b4f9e] p-5 text-white">
            <BadgeCheck className="h-9 w-9 text-emerald-300" />

            <h2 className="mt-4 text-lg font-bold">
              Profile-based recommendations
            </h2>

            <p className="mt-2 text-sm leading-6 text-blue-100">
              JanSahayak will prioritize schemes relevant to your profile
              instead of showing unnecessary schemes.
            </p>
          </section>
        </aside>
      </div>

      {showResults && (
        <section className="mt-6 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <Sparkles className="h-6 w-6 text-blue-700" />

                <h2 className="text-2xl font-bold text-slate-900">
                  Your Eligibility Results
                </h2>
              </div>

              <p className="mt-2 text-sm text-slate-500">
                {matchedSchemes.length} schemes checked against your current
                profile details.
              </p>
            </div>

            <span
              className={`inline-flex items-center gap-2 self-start rounded-full px-4 py-2 text-xs font-bold ${checkError
                ? "bg-rose-50 text-rose-700"
                : "bg-emerald-50 text-emerald-700"
                }`}
            >
              {checkError ? (
                <>
                  <CircleAlert className="h-4 w-4" />
                  Check failed
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  Matching completed
                </>
              )}
            </span>
          </div>

          {checkError && (
            <div
              className="mt-4 flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4"
              role="alert"
            >
              <CircleAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-700" />

              <p className="text-sm leading-6 text-rose-800">{checkError}</p>
            </div>
          )}

          <div className="mt-6 space-y-4">
            {matchedSchemes.map((scheme) => (
              <article
                key={scheme.id}
                className="rounded-2xl border border-slate-200 p-5 transition hover:border-blue-300 hover:shadow-sm"
              >
                <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {scheme.notEvaluated ? (
                        <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-bold text-slate-600">
                          Not Evaluated
                        </span>
                      ) : scheme.match !== null ? (
                        <span
                          className={`rounded-full px-3 py-1 text-[11px] font-bold ${scheme.match >= 85
                            ? "bg-emerald-50 text-emerald-700"
                            : scheme.match >= 50
                              ? "bg-amber-50 text-amber-700"
                              : "bg-rose-50 text-rose-700"
                            }`}
                        >
                          {scheme.match}% Profile Match
                        </span>
                      ) : (
                        <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-bold text-slate-600">
                          Unable to Calculate
                        </span>
                      )}

                      {(() => {
                        const statusVariant = eligibilityStatusVariant(scheme.status);
                        return (
                          <span
                            className={`rounded-full px-3 py-1 text-[11px] font-bold ${statusVariant.badge}`}
                          >
                            {scheme.status}
                          </span>
                        );
                      })()}
                    </div>

                    <h3 className="mt-3 text-lg font-bold text-slate-900">
                      {scheme.title}
                    </h3>

                    <p className="mt-2 text-sm font-semibold text-emerald-700">
                      {scheme.benefit}
                    </p>

                    {scheme.reason && (
                      <p className="mt-3 text-sm leading-6 text-slate-600">
                        {scheme.reason}
                      </p>
                    )}

                    {scheme.matchedCriteria?.length > 0 && (
                      <div className="mt-4 rounded-xl border border-emerald-100 bg-emerald-50 p-3">
                        <p className="text-xs font-bold text-emerald-800">
                          Matched criteria
                        </p>
                        <ul className="mt-1.5 space-y-1 text-xs leading-5 text-emerald-900">
                          {scheme.matchedCriteria.map((item, index) => (
                            <li key={eligibilityItemKey(item, index)}>
                              {eligibilityItemText(item)}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {scheme.failedCriteria?.length > 0 && (
                      <div className="mt-2 rounded-xl border border-rose-100 bg-rose-50 p-3">
                        <p className="text-xs font-bold text-rose-800">
                          Criteria not met
                        </p>
                        <ul className="mt-1.5 space-y-1 text-xs leading-5 text-rose-900">
                          {scheme.failedCriteria.map((item, index) => (
                            <li key={eligibilityItemKey(item, index)}>
                              {eligibilityItemText(item)}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {scheme.missingCriteria?.length > 0 && (
                      <div className="mt-2 rounded-xl border border-amber-100 bg-amber-50 p-3">
                        <p className="text-xs font-bold text-amber-800">
                          Missing information
                        </p>
                        <ul className="mt-1.5 space-y-1 text-xs leading-5 text-amber-900">
                          {scheme.missingCriteria.map((item, index) => (
                            <li key={eligibilityItemKey(item, index)}>
                              {eligibilityItemText(item)}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>

                  <Link
                    to={`/schemes/${scheme.id}`}
                    className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-3 text-sm font-bold text-white transition hover:bg-blue-800"
                  >
                    View Scheme
                    <ChevronRight className="h-4 w-4" />
                  </Link>
                </div>
              </article>
            ))}
          </div>

          <div className="mt-6 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
            <CircleAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />

            <p className="text-sm leading-6 text-amber-800">
              These results are preliminary recommendations. Official
              eligibility and document verification will be completed by the
              respective government department.
            </p>
          </div>
        </section>
      )}
    </div>
  );
}

function FormField({ label, children }) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-bold text-slate-700">
        {label}
      </span>

      {children}
    </label>
  );
}

function SummaryItem({ icon: Icon, label, value }) {
  return (
    <div className="flex items-start gap-3 rounded-xl bg-slate-50 p-3">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-blue-700 shadow-sm">
        <Icon className="h-4 w-4" />
      </div>

      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
          {label}
        </p>

        <p className="mt-1 break-words text-sm font-bold text-slate-800">
          {value || "Not provided"}
        </p>
      </div>
    </div>
  );
}

export default EligibilityCheckerPage;