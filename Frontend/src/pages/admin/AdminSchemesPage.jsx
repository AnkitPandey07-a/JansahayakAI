import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import {
  ArrowUpDown,
  BookOpen,
  CheckCircle2,
  Clock,
  FileText,
  LayoutGrid,
  List,
  LoaderCircle,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import schemeService from "../../services/schemeService";

const CATEGORIES = ["All", "Agriculture", "Education", "Healthcare", "Employment", "Women", "Housing", "Business", "Social Welfare", "Scholarship", "Pension", "Financial Assistance", "Skill Development", "Other"];
const STATUSES = ["All", "Active", "Inactive", "Upcoming", "Expired"];

const STATUS_COLORS = {
  Active: "bg-emerald-100 text-emerald-700",
  Inactive: "bg-slate-100 text-slate-500",
  Upcoming: "bg-amber-100 text-amber-700",
  Expired: "bg-red-100 text-red-500",
};

function StatusBadge({ status }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_COLORS[status] ?? "bg-slate-100 text-slate-500"}`}>
      {status}
    </span>
  );
}

function PublicationBadge({ status, reviewStatus }) {
  const labels = {
    approved: "Published",
    pending_review: reviewStatus === "reviewed" ? "Ready to publish" : "Not published - review required",
    rejected: "Rejected",
    draft: "Draft",
  };
  const classes = status === "approved"
    ? "bg-emerald-50 text-emerald-700"
    : status === "rejected"
      ? "bg-red-50 text-red-700"
      : "bg-amber-50 text-amber-700";

  return (
    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${classes}`}>
      {labels[status] || "Review required"}
    </span>
  );
}

function SchemeCard({ scheme, onToggleStatus, onDelete }) {
  return (
    <div className="relative flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={scheme.status} />
        <PublicationBadge
          status={scheme.approvalStatus}
          reviewStatus={scheme.eligibilityReview?.reviewStatus}
        />
        <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-700">
          {scheme.category}
        </span>
      </div>

      <div>
        <h3 className="text-sm font-bold text-slate-900 leading-snug">{scheme.title}</h3>
        <p className="mt-0.5 text-xs text-blue-600">{scheme.ministry}</p>
      </div>

      <p className="text-xs text-slate-500 line-clamp-2">{scheme.description}</p>

      <div className="flex items-center gap-2 border-t border-slate-100 pt-3">
        <Link
          to={`/admin/schemes/${scheme._id}/edit`}
          className="flex flex-1 items-center justify-center gap-1 rounded-xl border border-blue-200 bg-blue-50 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 transition-colors"
        >
          <Pencil className="h-3.5 w-3.5" />
          {scheme.approvalStatus === "approved" ? "Edit" : "Review / Edit"}
        </Link>
        <button
          onClick={() => onToggleStatus(scheme)}
          className="flex flex-1 items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition-colors"
        >
          <ArrowUpDown className="h-3.5 w-3.5" />
          {scheme.status === "Active" ? "Deactivate" : "Activate"}
        </button>
        <button
          onClick={() => onDelete(scheme)}
          className="flex items-center justify-center rounded-xl border border-red-100 bg-red-50 p-1.5 text-red-500 hover:bg-red-100 transition-colors"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

export default function AdminSchemesPage() {
  const [schemes, setSchemes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [viewMode, setViewMode] = useState("grid");
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [sortField, setSortField] = useState(null);
  const [sortDir, setSortDir] = useState("asc");

  const fetchSchemes = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await schemeService.getAdminSchemes();
      const data = res?.data || res;
      setSchemes(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err?.message || "Failed to load schemes.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSchemes();
  }, []);

  const handleToggleStatus = async (scheme) => {
    const newStatus = scheme.status === "Active" ? "Inactive" : "Active";
    try {
      await schemeService.updateScheme(scheme._id, { status: newStatus });
      setSchemes((prev) =>
        prev.map((s) => (s._id === scheme._id ? { ...s, status: newStatus } : s))
      );
    } catch (err) {
      alert(err?.message || "Failed to update scheme status.");
    }
  };

  const handleDelete = async (scheme) => {
    if (!window.confirm(`Delete "${scheme.title}"? This cannot be undone.`)) return;
    try {
      await schemeService.deleteScheme(scheme._id);
      setSchemes((prev) => prev.filter((s) => s._id !== scheme._id));
    } catch (err) {
      alert(err?.message || "Failed to delete scheme.");
    }
  };

  const handleSort = (field) => {
    if (sortField === field) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDir("asc");
    }
  };

  const filtered = useMemo(() => {
    let result = schemes.filter((s) => {
      const matchSearch =
        !search ||
        s.title?.toLowerCase().includes(search.toLowerCase()) ||
        s.ministry?.toLowerCase().includes(search.toLowerCase());
      const matchCat = categoryFilter === "All" || s.category === categoryFilter;
      const matchStatus = statusFilter === "All" || s.status === statusFilter;
      return matchSearch && matchCat && matchStatus;
    });

    if (sortField) {
      result = [...result].sort((a, b) => {
        let va = a[sortField] ?? "";
        let vb = b[sortField] ?? "";
        if (typeof va === "string") va = va.toLowerCase();
        if (typeof vb === "string") vb = vb.toLowerCase();
        if (va < vb) return sortDir === "asc" ? -1 : 1;
        if (va > vb) return sortDir === "asc" ? 1 : -1;
        return 0;
      });
    }
    return result;
  }, [schemes, search, categoryFilter, statusFilter, sortField, sortDir]);

  const activeCount = schemes.filter((s) => s.status === "Active").length;
  const inactiveCount = schemes.filter((s) => s.status !== "Active").length;

  const selectClass =
    "rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

  const SortIcon = ({ field }) => (
    <ArrowUpDown
      className={`inline h-3.5 w-3.5 ml-1 ${sortField === field ? "text-blue-600" : "text-slate-300"}`}
    />
  );

  return (
    <div className="min-h-screen bg-[#f0f4f8] p-6">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Scheme Management</h1>
          <p className="mt-1 text-sm text-slate-500">Manage all government schemes, eligibility rules, and content.</p>
        </div>
        <Link
          to="/admin/schemes/new"
          className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 transition-colors shadow-sm"
        >
          <Plus className="h-4 w-4" /> Add New Scheme
        </Link>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
        {[
          { label: "Total Schemes", value: schemes.length, icon: BookOpen, color: "text-blue-600 bg-blue-50" },
          { label: "Active", value: activeCount, icon: CheckCircle2, color: "text-emerald-600 bg-emerald-50" },
          { label: "Inactive / Other", value: inactiveCount, icon: Clock, color: "text-amber-600 bg-amber-50" },
          { label: "Showing", value: filtered.length, icon: FileText, color: "text-purple-600 bg-purple-50" },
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

      <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search schemes..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-4 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
        </div>
        <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className={selectClass}>
          {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={selectClass}>
          {STATUSES.map((s) => <option key={s}>{s}</option>)}
        </select>
        <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50 p-1">
          <button
            onClick={() => setViewMode("grid")}
            className={`rounded-lg p-1.5 transition-colors ${viewMode === "grid" ? "bg-white shadow-sm text-blue-700" : "text-slate-400 hover:text-slate-600"}`}
          >
            <LayoutGrid className="h-4 w-4" />
          </button>
          <button
            onClick={() => setViewMode("table")}
            className={`rounded-lg p-1.5 transition-colors ${viewMode === "table" ? "bg-white shadow-sm text-blue-700" : "text-slate-400 hover:text-slate-600"}`}
          >
            <List className="h-4 w-4" />
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <LoaderCircle className="h-8 w-8 animate-spin text-blue-700" />
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center">
          <p className="text-sm font-semibold text-red-700">{error}</p>
          <button onClick={fetchSchemes} className="mt-3 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700">
            Retry
          </button>
        </div>
      ) : (
        <>
          <p className="mb-4 text-xs text-slate-400">
            Showing <span className="font-semibold text-slate-600">{filtered.length}</span> of {schemes.length} schemes
          </p>

          {viewMode === "grid" && (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {filtered.length === 0 ? (
                <div className="col-span-full rounded-2xl border border-dashed border-slate-300 bg-white py-16 text-center text-slate-400">
                  No schemes match your filters.
                </div>
              ) : (
                filtered.map((scheme) => (
                  <SchemeCard
                    key={scheme._id}
                    scheme={scheme}
                    onToggleStatus={handleToggleStatus}
                    onDelete={handleDelete}
                  />
                ))
              )}
            </div>
          )}

          {viewMode === "table" && (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">
                      {[
                        { label: "Title", field: "title" },
                        { label: "Category", field: "category" },
                        { label: "Ministry", field: "ministry" },
                        { label: "Status", field: "status" },
                        { label: "Publication", field: null },
                        { label: "Mode", field: "applicationMode" },
                        { label: "Actions", field: null },
                      ].map(({ label, field }) => (
                        <th
                          key={label}
                          className={`px-4 py-3 ${field ? "cursor-pointer hover:text-slate-700 select-none" : ""}`}
                          onClick={field ? () => handleSort(field) : undefined}
                        >
                          {label}
                          {field && <SortIcon field={field} />}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filtered.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-12 text-center text-slate-400">
                          No schemes match your filters.
                        </td>
                      </tr>
                    ) : (
                      filtered.map((scheme) => (
                        <tr key={scheme._id} className="hover:bg-slate-50 transition-colors">
                          <td className="px-4 py-3">
                            <div className="flex flex-col">
                              <span className="font-semibold text-slate-900 leading-snug max-w-[200px] truncate">{scheme.title}</span>
                              <span className="text-xs text-slate-400 max-w-[200px] truncate">{scheme.slug}</span>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-700">
                              {scheme.category}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">{scheme.ministry}</td>
                          <td className="px-4 py-3">
                            <StatusBadge status={scheme.status} />
                          </td>
                          <td className="px-4 py-3">
                            <PublicationBadge
                              status={scheme.approvalStatus}
                              reviewStatus={scheme.eligibilityReview?.reviewStatus}
                            />
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600">{scheme.applicationMode}</td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-1.5">
                              <Link
                                to={`/admin/schemes/${scheme._id}/edit`}
                                className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-100 transition-colors"
                              >
                                <Pencil className="h-3 w-3" /> Edit
                              </Link>
                              <button
                                onClick={() => handleToggleStatus(scheme)}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition-colors"
                              >
                                <ArrowUpDown className="h-3 w-3" />
                                {scheme.status === "Active" ? "Deactivate" : "Activate"}
                              </button>
                              <button
                                onClick={() => handleDelete(scheme)}
                                className="inline-flex items-center rounded-lg border border-red-100 bg-red-50 p-1.5 text-red-500 hover:bg-red-100 transition-colors"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
