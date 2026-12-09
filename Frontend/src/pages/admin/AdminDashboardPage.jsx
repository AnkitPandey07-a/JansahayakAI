import { Link } from "react-router";
import {
  PlusCircle,
  Download,
  BarChart3,
  Users,
  Settings,
} from "lucide-react";

// ─── Static Data ─────────────────────────────────────────────────────────────

const quickActions = [
  { label: "Add New Scheme", icon: PlusCircle, to: "/admin/schemes", color: "text-blue-700 bg-blue-50 hover:bg-blue-100" },
  { label: "Export Report", icon: Download, to: "/admin/analytics", color: "text-emerald-700 bg-emerald-50 hover:bg-emerald-100" },
  { label: "View Analytics", icon: BarChart3, to: "/admin/analytics", color: "text-indigo-700 bg-indigo-50 hover:bg-indigo-100" },
  { label: "Manage Users", icon: Users, to: "/admin/users", color: "text-orange-700 bg-orange-50 hover:bg-orange-100" },
  { label: "System Settings", icon: Settings, to: "/admin/settings", color: "text-slate-700 bg-slate-100 hover:bg-slate-200" },
];

const activityLog = [];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function todayLabel() {
  return new Date().toLocaleDateString("en-IN", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function AdminDashboardPage() {
  return (
    <div className="min-h-screen bg-[#f0f4f8] pb-10">
      {/* ── Header Banner ── */}
      <div className="bg-gradient-to-r from-[#1a0a2e] via-[#2d1b5e] to-[#1a3a6b] px-6 py-8 md:px-10">
        <div className="flex flex-col gap-1 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-white md:text-3xl">
              🛡️ JanSahayak Admin Portal
            </h1>
            <p className="mt-1 text-sm text-purple-200">
              Government Scheme Management &amp; Oversight Platform
            </p>
          </div>
          <div className="mt-3 rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-right md:mt-0">
            <p className="text-xs text-purple-200">Today</p>
            <p className="text-sm font-semibold text-white">{todayLabel()}</p>
          </div>
        </div>
      </div>

      <div className="px-6 md:px-10">
        {/* ── Bottom Row: 2 Panels ── */}
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Quick Actions */}
          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-100 px-6 py-4">
              <h2 className="text-base font-semibold text-slate-900">Quick Actions</h2>
              <p className="mt-0.5 text-xs text-slate-500">Common administrative tasks</p>
            </div>
            <div className="grid grid-cols-2 gap-3 p-5">
              {quickActions.map((action) => {
                const Icon = action.icon;
                return (
                  <Link
                    key={action.label}
                    to={action.to}
                    className={`flex flex-col items-center gap-2 rounded-xl p-3 text-center transition-all ${action.color}`}
                  >
                    <Icon className="h-5 w-5" />
                    <span className="text-xs font-medium leading-tight">{action.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>

          {/* Activity Log */}
          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-100 px-6 py-4">
              <h2 className="text-base font-semibold text-slate-900">Recent Activity Log</h2>
              <p className="mt-0.5 text-xs text-slate-500">Admin actions &amp; system events</p>
            </div>
            <div className="divide-y divide-slate-50 px-5 py-2">
              {activityLog.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-400">
                  No activity logged yet.
                </p>
              ) : (
                activityLog.map((item, idx) => {
                  const Icon = item.icon;
                  return (
                    <div key={idx} className="flex items-start gap-3 py-2.5">
                      <div className="mt-0.5 shrink-0">
                        <Icon className={`h-4 w-4 ${item.color}`} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs text-slate-700 leading-snug">{item.action}</p>
                        <p className="mt-0.5 text-xs text-slate-400">{item.time}</p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
