import { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Save,
  Info,
  ShieldCheck,
  FileText,
  Link2,
  LoaderCircle,
  RefreshCw,
  CheckSquare,
  Square,
} from "lucide-react";
import schemeService from "../../services/schemeService";
import aiService from "../../services/aiService";

const CATEGORIES = [
  "Agriculture", "Education", "Healthcare", "Employment", "Women",
  "Housing", "Business", "Social Welfare", "Scholarship", "Pension",
  "Financial Assistance", "Skill Development", "Other",
];
const GENDERS = ["Any", "Male", "Female", "Other"];
const SOCIAL_CATEGORIES = ["General", "EWS", "OBC", "SC", "ST", "Any"];
const MARITAL_STATUSES = ["Any", "Single", "Married", "Widowed", "Divorced"];
const APPLICATION_MODES = ["Online", "Offline", "Both"];
const STATUSES = ["Active", "Inactive", "Upcoming", "Expired"];

const BLANK_FORM = {
  title: "",
  slug: "",
  description: "",
  ministry: "",
  category: "Education",
  benefits: "",
  requiredDocuments: "",
  applicationMode: "Online",
  applicationLink: "",
  applicationProcess: "",
  status: "Active",
  eligibility: {
    minAge: "",
    maxAge: "",
    minIncome: "",
    maxIncome: "",
    gender: "Any",
    socialCategories: [],
    occupations: "",
    states: "",
    disabilityRequired: false,
    maritalStatus: "Any",
  },
};

const TABS = [
  { id: 1, label: "Basic Info", icon: Info },
  { id: 2, label: "Eligibility", icon: ShieldCheck },
  { id: 3, label: "Content", icon: FileText },
  { id: 4, label: "Links & Docs", icon: Link2 },
];

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition";
const labelClass = "mb-2 block text-sm font-semibold text-slate-700";
const textareaClass =
  "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition resize-none";

function FieldGroup({ label, children, error, hint }) {
  return (
    <div className="flex flex-col">
      <label className={labelClass}>{label}</label>
      {children}
      {hint && <p className="mt-1 text-xs text-slate-400">{hint}</p>}
      {error && <p className="mt-1 text-xs text-red-500 font-medium">{error}</p>}
    </div>
  );
}

// Convert array to newline-separated string for textarea
function arrToText(arr) {
  if (!Array.isArray(arr)) return "";
  return arr.join("\n");
}

// Convert newline-separated string to array, filtering empty lines
function textToArr(text) {
  return text
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
}

// Auto-generate slug from title
function toSlug(title) {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

export default function AdminSchemeEditorPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEditMode = Boolean(id);

  const [formData, setFormData] = useState(BLANK_FORM);
  const [activeTab, setActiveTab] = useState(1);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(isEditMode);
  const [saving, setSaving] = useState(false);
  const [fetchError, setFetchError] = useState(null);
  const [schemeMeta, setSchemeMeta] = useState(null);
  const [savedFormData, setSavedFormData] = useState(null);
  const [documents, setDocuments] = useState([]);
  const [documentsError, setDocumentsError] = useState(null);
  const [refreshingDocuments, setRefreshingDocuments] = useState(false);
  const [reviewNotes, setReviewNotes] = useState("");
  const [reviewConfirmed, setReviewConfirmed] = useState(false);
  const [reviewSaving, setReviewSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [workflowError, setWorkflowError] = useState(null);
  const [workflowMessage, setWorkflowMessage] = useState(null);

  useEffect(() => {
    if (!isEditMode) return;
    const load = async () => {
      try {
        const [schemeResult, documentsResult] = await Promise.allSettled([
          schemeService.getAdminSchemeById(id),
          aiService.getDocuments(id),
        ]);
        if (schemeResult.status === "rejected") throw schemeResult.reason;

        const s = schemeResult.value?.data || schemeResult.value;
        const loadedFormData = {
          title: s.title || "",
          slug: s.slug || "",
          description: s.description || "",
          ministry: s.ministry || "",
          category: s.category || "Education",
          benefits: arrToText(s.benefits),
          requiredDocuments: arrToText(s.requiredDocuments),
          applicationMode: s.applicationMode || "Online",
          applicationLink: s.applicationLink || "",
          applicationProcess: arrToText(s.applicationProcess),
          status: s.status || "Active",
          eligibility: {
            minAge: s.eligibility?.minAge ?? "",
            maxAge: s.eligibility?.maxAge ?? "",
            minIncome: s.eligibility?.minIncome ?? "",
            maxIncome: s.eligibility?.maxIncome ?? "",
            gender: s.eligibility?.gender || "Any",
            socialCategories: s.eligibility?.socialCategories || [],
            occupations: arrToText(s.eligibility?.occupations),
            states: arrToText(s.eligibility?.states),
            disabilityRequired: s.eligibility?.disabilityRequired || false,
            maritalStatus: s.eligibility?.maritalStatus || "Any",
          },
        };
        setFormData(loadedFormData);
        setSavedFormData(loadedFormData);
        setSchemeMeta(s);
        setReviewNotes(s.eligibilityReview?.reviewNotes || "");

        if (documentsResult.status === "fulfilled") {
          const documentsData = documentsResult.value?.data || documentsResult.value;
          setDocuments(Array.isArray(documentsData) ? documentsData : []);
        } else {
          setDocumentsError(documentsResult.reason?.message || "Failed to load scheme documents.");
        }
      } catch (err) {
        setFetchError(err?.message || "Failed to load scheme.");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id, isEditMode]);

  const set = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: "" }));
  };

  const setEligibility = (field, value) => {
    setFormData((prev) => ({
      ...prev,
      eligibility: { ...prev.eligibility, [field]: value },
    }));
  };

  const toggleSocialCategory = (cat) => {
    setFormData((prev) => {
      const current = prev.eligibility.socialCategories;
      const updated = current.includes(cat)
        ? current.filter((c) => c !== cat)
        : [...current, cat];
      return { ...prev, eligibility: { ...prev.eligibility, socialCategories: updated } };
    });
  };

  const validate = () => {
    const e = {};
    if (!formData.title.trim()) e.title = "Title is required.";
    if (!formData.slug.trim()) e.slug = "Slug is required.";
    if (!formData.ministry.trim()) e.ministry = "Ministry is required.";
    if (!formData.description.trim()) e.description = "Description is required.";
    if (!formData.category) e.category = "Category is required.";
    return e;
  };

  const buildPayload = () => {
    const el = formData.eligibility;
    return {
      title: formData.title.trim(),
      slug: formData.slug.trim(),
      description: formData.description.trim(),
      ministry: formData.ministry.trim(),
      category: formData.category,
      benefits: textToArr(formData.benefits),
      requiredDocuments: textToArr(formData.requiredDocuments),
      applicationMode: formData.applicationMode,
      applicationLink: formData.applicationLink.trim() || undefined,
      applicationProcess: textToArr(formData.applicationProcess),
      status: formData.status,
      eligibility: {
        ...(el.minAge !== "" && { minAge: Number(el.minAge) }),
        ...(el.maxAge !== "" && { maxAge: Number(el.maxAge) }),
        ...(el.minIncome !== "" && { minIncome: Number(el.minIncome) }),
        ...(el.maxIncome !== "" && { maxIncome: Number(el.maxIncome) }),
        gender: el.gender,
        socialCategories: el.socialCategories,
        occupations: textToArr(el.occupations),
        states: textToArr(el.states),
        disabilityRequired: el.disabilityRequired,
        maritalStatus: el.maritalStatus,
      },
    };
  };

  const hasUnsavedChanges = isEditMode &&
    savedFormData != null &&
    JSON.stringify(formData) !== JSON.stringify(savedFormData);
  const allDocumentsCompleted =
    documents.length > 0 && documents.every((document) => document.status === "completed");

  const refreshDocuments = async () => {
    setRefreshingDocuments(true);
    setDocumentsError(null);
    try {
      const res = await aiService.getDocuments(id);
      const data = res?.data || res;
      setDocuments(Array.isArray(data) ? data : []);
    } catch (err) {
      setDocumentsError(err?.message || "Failed to load scheme documents.");
    } finally {
      setRefreshingDocuments(false);
    }
  };

  const handleReview = async () => {
    if (!schemeMeta || hasUnsavedChanges) return;
    if (!window.confirm(`Approve and publish "${formData.title}" for citizens?`)) {
      return;
    }

    setReviewSaving(true);
    setWorkflowError(null);
    setWorkflowMessage(null);
    try {
      const payload = buildPayload();
      const res = await schemeService.reviewScheme(id, {
        eligibility: payload.eligibility,
        requiredDocuments: payload.requiredDocuments,
        exclusionCriteria: schemeMeta.exclusionCriteria || [],
        officialSources: schemeMeta.officialSources || [],
        sourceReferences: schemeMeta.sourceReferences || [],
        reviewNotes: reviewNotes.trim(),
      });
      setSchemeMeta(res?.data || res);
      setReviewConfirmed(false);
      const publishRes = await schemeService.setSchemeApproval(id, {
        approvalStatus: "approved",
        reviewNotes: reviewNotes.trim(),
      });
      setSchemeMeta(publishRes?.data || publishRes);
      setWorkflowMessage("Eligibility reviewed and scheme published. PDF ingestion continues separately for RAG sources.");
    } catch (err) {
      setWorkflowError(err?.message || "Failed to save eligibility review.");
    } finally {
      setReviewSaving(false);
    }
  };

  const handlePublish = async () => {
    if (!window.confirm(`Approve and publish "${formData.title}" for citizens?`)) {
      return;
    }

    setPublishing(true);
    setWorkflowError(null);
    setWorkflowMessage(null);
    try {
      const res = await schemeService.setSchemeApproval(id, {
        approvalStatus: "approved",
        reviewNotes: reviewNotes.trim(),
      });
      setSchemeMeta(res?.data || res);
      setWorkflowMessage("Scheme published. Citizens can now find it in scheme search and RAG answers.");
    } catch (err) {
      setWorkflowError(err?.message || "Failed to publish scheme.");
    } finally {
      setPublishing(false);
    }
  };

  const handleSave = async () => {
    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      if (validationErrors.title || validationErrors.slug || validationErrors.ministry || validationErrors.description || validationErrors.category) {
        setActiveTab(1);
      }
      return;
    }

    setSaving(true);
    setWorkflowError(null);
    setWorkflowMessage(null);
    try {
      const payload = buildPayload();
      if (isEditMode) {
        const res = await schemeService.updateScheme(id, payload);
        const savedScheme = res?.data || res;
        setSchemeMeta(savedScheme);
        setSavedFormData(formData);
        setWorkflowMessage(
          savedScheme.approvalStatus === "approved"
            ? "Scheme changes saved. Publication remains approved."
            : "Scheme changes saved. Approve and publish it explicitly to make it visible to citizens."
        );
      } else {
        await schemeService.createScheme(payload);
        navigate("/admin/schemes");
      }
    } catch (err) {
      const message = err?.message || "Failed to save scheme.";
      if (isEditMode) {
        setWorkflowError(message);
      } else {
        alert(message);
      }
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f0f4f8]">
        <LoaderCircle className="h-8 w-8 animate-spin text-blue-700" />
      </div>
    );
  }

  if (fetchError) {
    return (
      <div className="min-h-screen bg-[#f0f4f8] p-6">
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center">
          <p className="text-sm font-semibold text-red-700">{fetchError}</p>
          <Link to="/admin/schemes" className="mt-3 inline-block rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700">
            Back to Schemes
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f0f4f8] p-6">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Link
            to="/admin/schemes"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 shadow-sm hover:bg-slate-50 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              {isEditMode ? `Edit: ${formData.title || "..."}` : "Add New Scheme"}
            </h1>
            <p className="mt-0.5 text-sm text-slate-500">
              {isEditMode ? "Update scheme details and eligibility rules." : "Create a new government scheme entry."}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Link
            to="/admin/schemes"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 transition-colors shadow-sm"
          >
            Cancel
          </Link>
          <button
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 transition-colors shadow-sm disabled:opacity-60"
          >
            {saving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {saving ? "Saving..." : "Save Scheme"}
          </button>
        </div>
      </div>

      <div className="mb-4 flex items-center gap-1 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-1 shadow-sm">
        {TABS.map(({ id: tabId, label, icon: Icon }) => (
          <button
            key={tabId}
            onClick={() => setActiveTab(tabId)}
            className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-all whitespace-nowrap ${
              activeTab === tabId
                ? "bg-blue-700 text-white shadow-sm"
                : "text-slate-500 hover:bg-slate-50 hover:text-slate-700"
            }`}
          >
            <Icon className="h-4 w-4" />
            <span className="hidden sm:inline">{label}</span>
            <span className="sm:hidden">{tabId}</span>
          </button>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">

        {/* Tab 1: Basic Info */}
        {activeTab === 1 && (
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <FieldGroup label="Scheme Title *" error={errors.title}>
                <input
                  type="text"
                  placeholder="e.g. PM Kisan Samman"
                  value={formData.title}
                  onChange={(e) => {
                    set("title", e.target.value);
                    if (!isEditMode) set("slug", toSlug(e.target.value));
                  }}
                  className={`${inputClass} ${errors.title ? "border-red-300" : ""}`}
                />
              </FieldGroup>
            </div>

            <FieldGroup label="Slug *" error={errors.slug} hint="URL-friendly identifier (auto-generated from title)">
              <input
                type="text"
                placeholder="e.g. pm-kisan-samman"
                value={formData.slug}
                onChange={(e) => set("slug", e.target.value)}
                className={`${inputClass} ${errors.slug ? "border-red-300" : ""}`}
              />
            </FieldGroup>

            <FieldGroup label="Ministry *" error={errors.ministry}>
              <input
                type="text"
                placeholder="e.g. Ministry of Agriculture"
                value={formData.ministry}
                onChange={(e) => set("ministry", e.target.value)}
                className={`${inputClass} ${errors.ministry ? "border-red-300" : ""}`}
              />
            </FieldGroup>

            <FieldGroup label="Category *" error={errors.category}>
              <select value={formData.category} onChange={(e) => set("category", e.target.value)} className={inputClass}>
                {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </FieldGroup>

            <FieldGroup label="Status">
              <select value={formData.status} onChange={(e) => set("status", e.target.value)} className={inputClass}>
                {STATUSES.map((s) => <option key={s}>{s}</option>)}
              </select>
            </FieldGroup>

            <FieldGroup label="Application Mode">
              <select value={formData.applicationMode} onChange={(e) => set("applicationMode", e.target.value)} className={inputClass}>
                {APPLICATION_MODES.map((m) => <option key={m}>{m}</option>)}
              </select>
            </FieldGroup>

            <div className="sm:col-span-2">
              <FieldGroup label="Description *" error={errors.description} hint="Displayed in scheme cards (1–2 sentences)">
                <textarea
                  rows={3}
                  placeholder="Brief description of the scheme..."
                  value={formData.description}
                  onChange={(e) => set("description", e.target.value)}
                  className={`${textareaClass} ${errors.description ? "border-red-300" : ""}`}
                />
              </FieldGroup>
            </div>
          </div>
        )}

        {/* Tab 2: Eligibility */}
        {activeTab === 2 && (
          <div className="grid gap-6 sm:grid-cols-2">
            <FieldGroup label="Minimum Age" hint="Leave blank for no minimum">
              <input
                type="number"
                min={0}
                value={formData.eligibility.minAge}
                onChange={(e) => setEligibility("minAge", e.target.value)}
                className={inputClass}
              />
            </FieldGroup>

            <FieldGroup label="Maximum Age" hint="Leave blank for no maximum">
              <input
                type="number"
                min={0}
                value={formData.eligibility.maxAge}
                onChange={(e) => setEligibility("maxAge", e.target.value)}
                className={inputClass}
              />
            </FieldGroup>

            <FieldGroup label="Minimum Annual Income (₹)" hint="Leave blank for no minimum">
              <input
                type="number"
                min={0}
                value={formData.eligibility.minIncome}
                onChange={(e) => setEligibility("minIncome", e.target.value)}
                className={inputClass}
              />
            </FieldGroup>

            <FieldGroup label="Maximum Annual Income (₹)" hint="Leave blank for no maximum">
              <input
                type="number"
                min={0}
                value={formData.eligibility.maxIncome}
                onChange={(e) => setEligibility("maxIncome", e.target.value)}
                className={inputClass}
              />
            </FieldGroup>

            <FieldGroup label="Gender">
              <select value={formData.eligibility.gender} onChange={(e) => setEligibility("gender", e.target.value)} className={inputClass}>
                {GENDERS.map((g) => <option key={g}>{g}</option>)}
              </select>
            </FieldGroup>

            <FieldGroup label="Marital Status">
              <select value={formData.eligibility.maritalStatus} onChange={(e) => setEligibility("maritalStatus", e.target.value)} className={inputClass}>
                {MARITAL_STATUSES.map((m) => <option key={m}>{m}</option>)}
              </select>
            </FieldGroup>

            <div className="sm:col-span-2">
              <label className={labelClass}>Social Categories</label>
              <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
                {SOCIAL_CATEGORIES.map((cat) => {
                  const checked = formData.eligibility.socialCategories.includes(cat);
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => toggleSocialCategory(cat)}
                      className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold transition-all ${
                        checked
                          ? "border-blue-300 bg-blue-50 text-blue-700"
                          : "border-slate-200 bg-white text-slate-500 hover:border-slate-300"
                      }`}
                    >
                      {checked ? <CheckSquare className="h-4 w-4" /> : <Square className="h-4 w-4" />}
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>

            <FieldGroup label="Eligible States" hint="One state per line. Leave blank for all India.">
              <textarea
                rows={3}
                placeholder={"Uttar Pradesh\nMaharashtra\nBihar"}
                value={formData.eligibility.states}
                onChange={(e) => setEligibility("states", e.target.value)}
                className={textareaClass}
              />
            </FieldGroup>

            <FieldGroup label="Eligible Occupations" hint="One occupation per line. Leave blank for all.">
              <textarea
                rows={3}
                placeholder={"Farmer\nLaborer\nStudent"}
                value={formData.eligibility.occupations}
                onChange={(e) => setEligibility("occupations", e.target.value)}
                className={textareaClass}
              />
            </FieldGroup>

            <div className="sm:col-span-2">
              <label className="flex cursor-pointer items-center gap-3">
                <button
                  type="button"
                  onClick={() => setEligibility("disabilityRequired", !formData.eligibility.disabilityRequired)}
                  className="flex items-center"
                >
                  {formData.eligibility.disabilityRequired ? (
                    <CheckSquare className="h-5 w-5 text-blue-700" />
                  ) : (
                    <Square className="h-5 w-5 text-slate-300" />
                  )}
                </button>
                <span className="text-sm font-semibold text-slate-700">Disability Required</span>
              </label>
            </div>
          </div>
        )}

        {/* Tab 3: Content */}
        {activeTab === 3 && (
          <div className="grid gap-5">
            <FieldGroup label="Benefits" hint="One benefit per line — each becomes a bullet point">
              <textarea
                rows={5}
                placeholder={"Financial assistance of ₹6,000/year\nFree training support\n..."}
                value={formData.benefits}
                onChange={(e) => set("benefits", e.target.value)}
                className={textareaClass}
              />
            </FieldGroup>

            <FieldGroup label="Application Process" hint="One step per line — each becomes a numbered step">
              <textarea
                rows={5}
                placeholder={"Visit the official portal\nRegister with Aadhaar\nFill the application form\nUpload required documents\nSubmit and track status"}
                value={formData.applicationProcess}
                onChange={(e) => set("applicationProcess", e.target.value)}
                className={textareaClass}
              />
            </FieldGroup>
          </div>
        )}

        {/* Tab 4: Links & Docs */}
        {activeTab === 4 && (
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <FieldGroup label="Required Documents" hint="One document per line">
                <textarea
                  rows={6}
                  placeholder={"Aadhaar Card\nIncome Certificate\nCaste Certificate\nBank Passbook\nPassport-size photo"}
                  value={formData.requiredDocuments}
                  onChange={(e) => set("requiredDocuments", e.target.value)}
                  className={textareaClass}
                />
              </FieldGroup>
            </div>

            <div className="sm:col-span-2">
              <FieldGroup label="Official Application Link" hint="Must be a valid URL (https://...)">
                <input
                  type="url"
                  placeholder="https://example.gov.in/apply"
                  value={formData.applicationLink}
                  onChange={(e) => set("applicationLink", e.target.value)}
                  className={inputClass}
                />
              </FieldGroup>
            </div>
          </div>
        )}
      </div>

      {isEditMode && schemeMeta && (
        <section className="mt-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Citizen visibility & RAG</h2>
              <p className="mt-1 max-w-3xl text-sm text-slate-500">
                A scheme appears to citizens after an admin reviews and publishes it. PDF ingestion is tracked separately and only affects RAG answers.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 text-xs font-semibold">
              <span className="rounded-full bg-blue-50 px-3 py-1 text-blue-700">
                Publication: {schemeMeta.approvalStatus === "approved"
                  ? "Published"
                  : schemeMeta.approvalStatus?.replaceAll("_", " ") || "pending review"}
              </span>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-700">
                Eligibility: {schemeMeta.eligibilityReview?.reviewStatus || "unreviewed"}
              </span>
            </div>
          </div>

          <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-bold text-slate-800">Uploaded scheme documents</h3>
              <div className="flex items-center gap-3">
                <span className={`text-xs font-semibold ${allDocumentsCompleted ? "text-emerald-700" : "text-amber-700"}`}>
                  {documents.filter((document) => document.status === "completed").length} / {documents.length} completed
                </span>
                <button
                  type="button"
                  onClick={refreshDocuments}
                  disabled={refreshingDocuments}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${refreshingDocuments ? "animate-spin" : ""}`} />
                  Refresh
                </button>
              </div>
            </div>
            {documentsError ? (
              <p className="mt-2 text-sm text-red-700">{documentsError}</p>
            ) : documents.length > 0 ? (
              <ul className="mt-3 space-y-2">
                {documents.map((document) => (
                  <li key={document._id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs">
                    <span className="font-medium text-slate-700">{document.originalName || document.title}</span>
                    <span className="capitalize text-slate-500">{document.status?.replaceAll("_", " ")}</span>
                    {document.error && (
                      <span className="w-full text-red-700">{document.error}</span>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-slate-500">Upload official PDFs from Document Management to add RAG sources. PDF ingestion does not block publication.</p>
            )}
          </div>

          {schemeMeta.approvalStatus !== "approved" && (
            <div className="mt-5 grid gap-4">
              {schemeMeta.eligibilityReview?.reviewStatus !== "reviewed" && (
                <>
                  <p className="text-sm text-slate-600">
                    Verify the scheme details, eligibility rules, required documents, and official links before approving publication.
                  </p>
                  <FieldGroup label="Review notes (optional)">
                    <textarea
                      rows={2}
                      value={reviewNotes}
                      onChange={(event) => setReviewNotes(event.target.value)}
                      className={textareaClass}
                      maxLength={2000}
                    />
                  </FieldGroup>
                  <label className="flex items-start gap-3 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      checked={reviewConfirmed}
                      onChange={(event) => setReviewConfirmed(event.target.checked)}
                      className="mt-1"
                    />
                    <span>I verified the eligibility rules and required documents against the official source.</span>
                  </label>
                  {hasUnsavedChanges && (
                    <p className="text-xs font-medium text-amber-700">
                      Save your scheme edits before starting the eligibility review.
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={handleReview}
                    disabled={!reviewConfirmed || hasUnsavedChanges || reviewSaving}
                    className="inline-flex w-fit items-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {reviewSaving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                    {reviewSaving ? "Reviewing and publishing..." : "Review, Approve & Publish"}
                  </button>
                </>
              )}

              {schemeMeta.eligibilityReview?.reviewStatus === "reviewed" && (
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-sm text-slate-600">
                    Eligibility has been reviewed. Approval publishes this scheme; PDF ingestion status is tracked separately for RAG.
                  </p>
                  <button
                    type="button"
                    onClick={handlePublish}
                    disabled={publishing}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {publishing ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                    {publishing ? "Publishing..." : "Approve & Publish"}
                  </button>
                </div>
              )}
            </div>
          )}

          {schemeMeta.approvalStatus === "approved" && (
            <p className="mt-5 flex items-center gap-2 text-sm font-semibold text-emerald-700">
              <CheckCircle2 className="h-4 w-4" /> Published and available to citizens.
            </p>
          )}
          {workflowError && (
            <p role="alert" className="mt-4 flex items-center gap-2 text-sm font-medium text-red-700">
              <AlertCircle className="h-4 w-4" /> {workflowError}
            </p>
          )}
          {workflowMessage && (
            <p role="status" className="mt-4 text-sm font-medium text-emerald-700">{workflowMessage}</p>
          )}
        </section>
      )}

      <div className="mt-4 flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-6 py-4 shadow-sm">
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <span>Tab {activeTab} of {TABS.length}</span>
          <span>·</span>
          <span>{TABS[activeTab - 1].label}</span>
        </div>
        <div className="flex items-center gap-3">
          {activeTab > 1 && (
            <button
              onClick={() => setActiveTab((t) => t - 1)}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 transition-colors"
            >
              ← Previous
            </button>
          )}
          {activeTab < TABS.length ? (
            <button
              onClick={() => setActiveTab((t) => t + 1)}
              className="rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 transition-colors"
            >
              Next →
            </button>
          ) : (
            <button
              onClick={handleSave}
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-800 transition-colors disabled:opacity-60"
            >
              {saving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {saving ? "Saving..." : "Save Scheme"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
