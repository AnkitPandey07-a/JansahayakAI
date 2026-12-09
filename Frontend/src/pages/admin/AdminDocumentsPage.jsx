import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import {
  CheckCircle2,
  FileText,
  LoaderCircle,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
  X,
  AlertCircle,
  Clock,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import aiService from "../../services/aiService";
import schemeService from "../../services/schemeService";

const STATUS_STYLES = {
  pending:    { label: "Pending",     cls: "bg-amber-100 text-amber-700" },
  processing: { label: "Processing",  cls: "bg-blue-100 text-blue-700" },
  completed:  { label: "Completed",   cls: "bg-emerald-100 text-emerald-700" },
  failed:     { label: "Failed",      cls: "bg-red-100 text-red-700" },
  ocr_required: { label: "OCR Required", cls: "bg-orange-100 text-orange-700" },
};

const DOC_TYPES = ["PDF", "DOCX", "Guideline", "FAQ", "Notification", "Circular", "Rules", "Other"];

function StatusBadge({ status }) {
  const s = STATUS_STYLES[status] || { label: status, cls: "bg-slate-100 text-slate-600" };
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${s.cls}`}>
      {s.label}
    </span>
  );
}

function formatBytes(bytes) {
  if (!bytes) return "—";
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// ── Upload Modal ──────────────────────────────────────────────────────────────

function UploadModal({ schemes, schemesLoading, schemesError, onClose, onUploaded }) {
  const fileInputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [fileError, setFileError] = useState("");
  const [schemeId, setSchemeId] = useState("");
  const [title, setTitle] = useState("");
  const [documentType, setDocumentType] = useState("PDF");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");

  const ALLOWED_EXTS = [".pdf", ".docx"];
  const ALLOWED_TYPES = [
    "application/pdf",
    "application/x-pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/zip",
    "application/x-zip-compressed",
    "application/octet-stream",
  ];
  const MAX_SIZE = 10 * 1024 * 1024;

  const handleFileChange = (e) => {
    const f = e.target.files?.[0] || null;
    setFileError("");
    if (!f) { setFile(null); return; }

    const ext = f.name.slice(f.name.lastIndexOf(".")).toLowerCase();
    const typeOk = !f.type || ALLOWED_TYPES.includes(f.type);
    const extOk = ALLOWED_EXTS.includes(ext);

    if (!typeOk || !extOk) {
      setFile(null);
      setFileError("Only PDF and DOCX files are allowed.");
      return;
    }
    if (f.size > MAX_SIZE) {
      setFile(null);
      setFileError("File exceeds the 10 MB size limit.");
      return;
    }
    setFile(f);
    // Auto-set documentType from extension
    if (ext === ".docx") setDocumentType("DOCX");
    else setDocumentType("PDF");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!file || !schemeId) return;

    setUploading(true);
    setUploadError("");
    try {
      const formData = new FormData();
      formData.append("document", file);
      formData.append("schemeId", schemeId);
      if (title.trim()) formData.append("title", title.trim());
      formData.append("documentType", documentType);

      const res = await aiService.uploadDocument(formData);
      const data = res?.data || res;
      onUploaded(data);
      onClose();
    } catch (err) {
      setUploadError(err?.message || "Upload failed. Please try again.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={onClose} />
      <form
        onSubmit={handleSubmit}
        className="relative w-full max-w-lg rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 className="text-lg font-bold text-slate-900">Upload Document</h2>
          <button type="button" onClick={onClose} className="rounded-xl p-2 text-slate-400 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 p-6">
          {/* File drop zone */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => fileInputRef.current?.click()}
            onKeyDown={(e) => e.key === "Enter" && fileInputRef.current?.click()}
            className="cursor-pointer rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-6 py-8 text-center hover:border-blue-400 hover:bg-blue-50 transition-colors"
          >
            <Upload className="mx-auto h-8 w-8 text-slate-400" />
            <p className="mt-3 text-sm font-semibold text-slate-700">
              {file ? file.name : "Click to select a file"}
            </p>
            <p className="mt-1 text-xs text-slate-400">PDF or DOCX · Max 10 MB</p>
            {fileError && <p className="mt-2 text-xs font-semibold text-red-600">{fileError}</p>}
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>

          {/* Scheme selector */}
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700">
              Scheme <span className="text-red-500">*</span>
            </label>
            <select
              value={schemeId}
              onChange={(e) => setSchemeId(e.target.value)}
              required
              disabled={schemesLoading || schemes.length === 0}
              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            >
              <option value="">Select a scheme...</option>
              {schemes.map((s) => (
                <option key={s._id || s.id} value={s._id || s.id}>{s.title || s.name || "Untitled Scheme"}</option>
              ))}
            </select>
            {schemesLoading && (
              <p className="mt-2 text-xs text-slate-500">Loading schemes...</p>
            )}
            {!schemesLoading && schemesError && (
              <p className="mt-2 text-xs font-semibold text-red-600">{schemesError}</p>
            )}
            {!schemesLoading && !schemesError && schemes.length === 0 && (
              <p className="mt-2 text-xs text-slate-600">
                No schemes are available to attach this document to.{" "}
                <Link
                  to="/admin/schemes/new"
                  className="font-semibold text-blue-700 underline"
                >
                  Add a scheme
                </Link>
                {" "}first.
              </p>
            )}
          </div>

          {/* Title (optional) */}
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700">
              Document Title <span className="text-slate-400 font-normal">(optional — defaults to scheme title)</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. PM Kisan Guidelines 2024"
              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          {/* Document type */}
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700">Document Type</label>
            <select
              value={documentType}
              onChange={(e) => setDocumentType(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            >
              {DOC_TYPES.map((t) => <option key={t}>{t}</option>)}
            </select>
          </div>

          {uploadError && (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <p className="text-sm text-red-700">{uploadError}</p>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-3 border-t border-slate-200 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!file || !schemeId || uploading}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
          >
            {uploading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            {uploading ? "Uploading..." : "Upload"}
          </button>
        </div>
      </form>
    </div>
  );
}

// ── Document Row ──────────────────────────────────────────────────────────────

function DocumentRow({ doc, onDelete, onReindex }) {
  const [expanded, setExpanded] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [reindexing, setReindexing] = useState(false);

  const handleDelete = async () => {
    if (!window.confirm(`Delete "${doc.title}"? This removes all extracted chunks.`)) return;
    setDeleting(true);
    try {
      await aiService.deleteDocument(doc._id);
      onDelete(doc._id);
    } catch (err) {
      alert(err?.message || "Delete failed.");
    } finally {
      setDeleting(false);
    }
  };

  const handleReindex = async () => {
    setReindexing(true);
    try {
      await aiService.reindexDocument(doc._id);
      onReindex(doc._id);
    } catch (err) {
      alert(err?.message || "Re-index failed.");
    } finally {
      setReindexing(false);
    }
  };

  const schemeTitle = doc.schemeId?.title || doc.schemeTitle || "—";

  return (
    <>
      <tr className="hover:bg-slate-50 transition-colors">
        <td className="px-4 py-3">
          <div className="flex flex-col">
            <span className="font-semibold text-slate-900 text-sm leading-snug max-w-[220px] truncate">{doc.title}</span>
            <span className="text-xs text-slate-400 max-w-[220px] truncate">{doc.originalName}</span>
          </div>
        </td>
        <td className="px-4 py-3 text-xs text-slate-600 max-w-[160px] truncate">{schemeTitle}</td>
        <td className="px-4 py-3">
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
            {doc.documentType}
          </span>
        </td>
        <td className="px-4 py-3"><StatusBadge status={doc.status} /></td>
        <td className="px-4 py-3 text-xs text-slate-600">{doc.chunkCount ?? 0}</td>
        <td className="px-4 py-3 text-xs text-slate-500">{formatBytes(doc.fileSize)}</td>
        <td className="px-4 py-3">
          <div className="flex items-center gap-1.5">
            <button
              onClick={handleReindex}
              disabled={reindexing || doc.status === "processing"}
              title="Re-index"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40"
            >
              {reindexing ? <LoaderCircle className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
              Re-index
            </button>
            <button
              onClick={handleDelete}
              disabled={deleting}
              title="Delete"
              className="inline-flex items-center rounded-lg border border-red-100 bg-red-50 p-1.5 text-red-500 hover:bg-red-100 disabled:opacity-40"
            >
              {deleting ? <LoaderCircle className="h-3 w-3 animate-spin" /> : <Trash2 className="h-3 w-3" />}
            </button>
            <button
              onClick={() => setExpanded((v) => !v)}
              className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 hover:bg-slate-50"
              title="Details"
            >
              {expanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
            </button>
          </div>
        </td>
      </tr>
      {expanded && (
        <tr className="bg-slate-50">
          <td colSpan={7} className="px-4 py-3">
            <div className="grid gap-2 text-xs text-slate-600 sm:grid-cols-2">
              <div><span className="font-semibold text-slate-500">Uploaded by:</span> {doc.uploadedBy?.fullName || doc.uploadedBy?.email || "—"}</div>
              <div><span className="font-semibold text-slate-500">MIME type:</span> {doc.mimeType}</div>
              <div><span className="font-semibold text-slate-500">Created:</span> {new Date(doc.createdAt).toLocaleString("en-IN")}</div>
              <div><span className="font-semibold text-slate-500">Version:</span> {doc.version}</div>
              {doc.error && (
                <div className="sm:col-span-2 rounded-lg border border-red-200 bg-red-50 p-2 text-red-700">
                  <span className="font-semibold">Error:</span> {doc.error}
                </div>
              )}
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function AdminDocumentsPage() {
  const [documents, setDocuments] = useState([]);
  const [schemes, setSchemes] = useState([]);
  const [schemesLoading, setSchemesLoading] = useState(true);
  const [schemesError, setSchemesError] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showUpload, setShowUpload] = useState(false);
  const [schemeFilter, setSchemeFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");

  const fetchDocuments = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await aiService.getDocuments(schemeFilter || undefined);
      const data = res?.data || res;
      setDocuments(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err?.message || "Failed to load documents.");
    } finally {
      setLoading(false);
    }
  };

  const fetchSchemes = async () => {
    setSchemesLoading(true);
    setSchemesError("");
    try {
      const res = await schemeService.getAdminSchemes();

      const unwrapSchemes = (value) => {
        if (Array.isArray(value)) return value;
        if (!value || typeof value !== "object") return [];
        for (const key of ["schemes", "items", "results", "data"]) {
          const extracted = unwrapSchemes(value[key]);
          if (extracted.length > 0) return extracted;
        }
        return [];
      };

      setSchemes(unwrapSchemes(res).filter((scheme) =>
        scheme.status === "Active" && scheme.isActive === true
      ));
    } catch (err) {
      setSchemes([]);
      setSchemesError(err?.message || "Failed to load schemes.");
    } finally {
      setSchemesLoading(false);
    }
  };

  useEffect(() => {
    fetchSchemes();
    fetchDocuments();
  }, []);

  // Re-fetch when scheme filter changes
  useEffect(() => {
    fetchDocuments();
  }, [schemeFilter]);

  const handleUploaded = (newDoc) => {
    // Optimistically prepend; full data arrives on next fetch
    const docToAdd = {
      ...newDoc,
      _id: newDoc._id || newDoc.documentId,
    };
    setDocuments((prev) => [docToAdd, ...prev]);
  };

  const handleDeleted = (id) => {
    setDocuments((prev) => prev.filter((d) => d._id !== id && d.documentId !== id));
  };

  const handleReindexed = (id) => {
    setDocuments((prev) =>
      prev.map((d) => (d._id === id ? { ...d, status: "pending", chunkCount: 0, error: null } : d))
    );
  };

  const filtered = documents.filter((d) => {
    if (statusFilter !== "All" && d.status !== statusFilter) return false;
    return true;
  });

  // Stats
  const total = documents.length;
  const completed = documents.filter((d) => d.status === "completed").length;
  const pending = documents.filter((d) => ["pending", "processing"].includes(d.status)).length;
  const failed = documents.filter((d) => ["failed", "ocr_required"].includes(d.status)).length;

  const selectClass = "rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

  return (
    <div className="min-h-screen bg-[#f0f4f8] p-6">
      {/* Header */}
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Document Management</h1>
          <p className="mt-1 text-sm text-slate-500">Upload PDF and DOCX scheme documents for RAG ingestion.</p>
        </div>
        <button
          onClick={() => setShowUpload(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 shadow-sm"
        >
          <Plus className="h-4 w-4" /> Upload Document
        </button>
      </div>

      {/* Stats */}
      <div className="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
        {[
          { label: "Total", value: total, icon: FileText, color: "text-blue-600 bg-blue-50" },
          { label: "Completed", value: completed, icon: CheckCircle2, color: "text-emerald-600 bg-emerald-50" },
          { label: "Processing", value: pending, icon: Clock, color: "text-amber-600 bg-amber-50" },
          { label: "Failed", value: failed, icon: AlertCircle, color: "text-red-600 bg-red-50" },
        ].map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${color}`}>
              <Icon className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-slate-500">{label}</p>
              <p className="text-xl font-bold text-slate-900">{value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center">
        <select
          value={schemeFilter}
          onChange={(e) => setSchemeFilter(e.target.value)}
          className={`flex-1 ${selectClass}`}
        >
          <option value="">All Schemes</option>
          {schemes.map((s) => (
            <option key={s._id || s.id} value={s._id || s.id}>{s.title || s.name || "Untitled Scheme"}</option>
          ))}
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={selectClass}>
          {["All", "pending", "processing", "completed", "failed", "ocr_required"].map((s) => (
            <option key={s} value={s}>{s === "All" ? "All Statuses" : STATUS_STYLES[s]?.label || s}</option>
          ))}
        </select>
        <button
          onClick={fetchDocuments}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
        >
          <RefreshCw className="h-4 w-4" /> Refresh
        </button>
      </div>

      {/* Table */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <LoaderCircle className="h-8 w-8 animate-spin text-blue-700" />
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center">
          <p className="text-sm font-semibold text-red-700">{error}</p>
          <button onClick={fetchDocuments} className="mt-3 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700">
            Retry
          </button>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">
                  <th className="px-4 py-3">Document</th>
                  <th className="px-4 py-3">Scheme</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Chunks</th>
                  <th className="px-4 py-3">Size</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-16 text-center text-slate-400">
                      No documents found. Upload a PDF or DOCX to get started.
                    </td>
                  </tr>
                ) : (
                  filtered.map((doc) => (
                    <DocumentRow
                      key={doc._id}
                      doc={doc}
                      onDelete={handleDeleted}
                      onReindex={handleReindexed}
                    />
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showUpload && (
        <UploadModal
          schemes={schemes}
          schemesLoading={schemesLoading}
          schemesError={schemesError}
          onClose={() => setShowUpload(false)}
          onUploaded={handleUploaded}
        />
      )}
    </div>
  );
}
