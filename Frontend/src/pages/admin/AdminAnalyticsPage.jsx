import {
  BookOpen,
  Download,
  Printer,
  FileSpreadsheet,
  FileDown,
} from "lucide-react";

const exportButtons = [
  { label: "PDF Report", icon: FileDown, bg: "bg-red-50 text-red-700 hover:bg-red-100 border-red-200" },
  { label: "Excel Data", icon: FileSpreadsheet, bg: "bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border-emerald-200" },
  { label: "CSV Export", icon: Download, bg: "bg-blue-50 text-blue-700 hover:bg-blue-100 border-blue-200" },
  { label: "Print View", icon: Printer, bg: "bg-slate-50 text-slate-700 hover:bg-slate-100 border-slate-200" },
];

// ─── Component ────────────────────────────────────────────────────────────────

export default function AdminAnalyticsPage() {
  return (
    <div className="min-h-screen bg-[#f0f4f8] pb-10">
      {/* ── Page Header ── */}
      <div className="border-b border-slate-200 bg-white px-6 py-6 md:px-10">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Analytics &amp; Reports</h1>
            <p className="mt-1 text-sm text-slate-500">
              Download reports for scheme activity
            </p>
          </div>
        </div>
      </div>

      <div className="px-6 md:px-10">
        <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <BookOpen className="mx-auto h-10 w-10 text-slate-300" />
          <p className="mt-3 text-sm text-slate-500">No scheme analytics data available yet.</p>
        </div>

        {/* ── Export Section ── */}
        <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-slate-900">Export Reports</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Download analytics data in your preferred format
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {exportButtons.map((btn) => {
              const Icon = btn.icon;
              return (
                <button
                  key={btn.label}
                  onClick={() => alert("Export feature coming soon!")}
                  className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium transition-all ${btn.bg}`}
                >
                  <Icon className="h-4 w-4" />
                  {btn.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
