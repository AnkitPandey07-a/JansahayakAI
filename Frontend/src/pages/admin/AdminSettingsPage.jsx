import {
  AlertTriangle,
  Bell,
  Check,
  CheckCircle2,
  Database,
  Download,
  Globe2,
  Lock,
  RefreshCcw,
  Save,
  Server,
  Settings,
  ShieldCheck,
  Sliders,
  Users,
} from "lucide-react";
import { useState } from "react";

function AdminSettingsPage() {
  const [activeTab, setActiveTab] = useState("general");
  const [toastMessage, setToastMessage] = useState("");

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(""), 3000);
  };

  // General Settings State
  const [generalSettings, setGeneralSettings] = useState({
    portalName: "JanSahayak AI Governance & Scheme Portal",
    portalTagline: "Citizen-Centric Smart Digital Welfare Platform",
    contactEmail: "admin@jansahayak.gov.in",
    helplineNumber: "1800-112-9999",
    defaultLanguage: "Bilingual (English + Hindi)",
    timezone: "IST (UTC+05:30)",
    maintenanceMode: false,
  });

  // Notifications Settings State
  const [notifSettings, setNotifSettings] = useState({
    emailOnGrievance: true,
    smsOnUrgent: true,
    dailySummary: true,
    weeklyReport: false,
    digestFrequency: "Immediately",
  });

  // Access & Security State
  const [accessSettings, setAccessSettings] = useState({
    defaultRole: "citizen",
    requireAadhaarVerify: true,
    requirePhoneOtp: true,
    maxLoginAttempts: 5,
    sessionTimeout: "4 Hours",
    twoFactorEnforced: true,
  });

  return (
    <div className="mx-auto max-w-[1500px] space-y-6">
      {/* Toast Alert */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-2xl bg-emerald-700 px-4 py-3 text-sm font-semibold text-white shadow-xl">
          <CheckCircle2 className="h-5 w-5" />
          {toastMessage}
        </div>
      )}

      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
          System Settings & Configuration
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Manage system preferences, access controls, notifications, and infrastructure status
        </p>
      </div>

      {/* Settings Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {[
          { key: "general", label: "General & Branding", icon: Sliders },
          { key: "notifications", label: "Alerts & Notifications", icon: Bell },
          { key: "access", label: "User Access & Security", icon: Lock },
          { key: "system", label: "System Status & Logs", icon: Server },
        ].map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => setActiveTab(key)}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition ${
              activeTab === key
                ? "bg-blue-700 text-white shadow-sm"
                : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {/* Tab 1: General */}
      {activeTab === "general" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-bold text-slate-900">
            Portal Information & Defaults
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Configure the identity and contact details visible across the citizen portal.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              showToast("General settings updated successfully!");
            }}
            className="mt-6 space-y-5"
          >
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-700">
                  Portal Title
                </label>
                <input
                  type="text"
                  value={generalSettings.portalName}
                  onChange={(e) =>
                    setGeneralSettings({
                      ...generalSettings,
                      portalName: e.target.value,
                    })
                  }
                  className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-700">
                  Portal Tagline
                </label>
                <input
                  type="text"
                  value={generalSettings.portalTagline}
                  onChange={(e) =>
                    setGeneralSettings({
                      ...generalSettings,
                      portalTagline: e.target.value,
                    })
                  }
                  className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-700">
                  Official Support Email
                </label>
                <input
                  type="email"
                  value={generalSettings.contactEmail}
                  onChange={(e) =>
                    setGeneralSettings({
                      ...generalSettings,
                      contactEmail: e.target.value,
                    })
                  }
                  className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-700">
                  Toll-Free Helpline Number
                </label>
                <input
                  type="text"
                  value={generalSettings.helplineNumber}
                  onChange={(e) =>
                    setGeneralSettings({
                      ...generalSettings,
                      helplineNumber: e.target.value,
                    })
                  }
                  className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-700">
                  Primary Language Setting
                </label>
                <select
                  value={generalSettings.defaultLanguage}
                  onChange={(e) =>
                    setGeneralSettings({
                      ...generalSettings,
                      defaultLanguage: e.target.value,
                    })
                  }
                  className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                >
                  <option>Bilingual (English + Hindi)</option>
                  <option>English Only</option>
                  <option>हिन्दी (Hindi Only)</option>
                </select>
              </div>

              <div>
                <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-700">
                  System Timezone
                </label>
                <select
                  value={generalSettings.timezone}
                  onChange={(e) =>
                    setGeneralSettings({
                      ...generalSettings,
                      timezone: e.target.value,
                    })
                  }
                  className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                >
                  <option>IST (UTC+05:30) - Indian Standard Time</option>
                  <option>UTC (Coordinated Universal Time)</option>
                </select>
              </div>
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-bold text-amber-900">
                    Maintenance Mode
                  </p>
                  <p className="mt-0.5 text-xs text-amber-700">
                    When active, access to citizen portal services is temporarily paused.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setGeneralSettings({
                      ...generalSettings,
                      maintenanceMode: !generalSettings.maintenanceMode,
                    })
                  }
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors ${
                    generalSettings.maintenanceMode
                      ? "bg-amber-600"
                      : "bg-slate-300"
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-md transition-transform ${
                      generalSettings.maintenanceMode
                        ? "translate-x-5"
                        : "translate-x-0.5"
                    }`}
                  />
                </button>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-blue-800"
              >
                <Save className="h-4 w-4" />
                Save General Settings
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Tab 2: Notifications */}
      {activeTab === "notifications" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-bold text-slate-900">
            Administrative Alert Subscriptions
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Configure how and when officers receive grievance and system updates.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              showToast("Notification rules saved successfully!");
            }}
            className="mt-6 space-y-4"
          >
            {[
              {
                id: "emailOnGrievance",
                title: "Email alerts on citizen complaints / grievances",
                desc: "Notify assigned nodal grievance officers when a new ticket is opened.",
              },
              {
                id: "smsOnUrgent",
                title: "SMS notifications for High Priority / Escalated issues",
                desc: "Send high-priority SMS alerts for complaints unresolved beyond 7 business days.",
              },
              {
                id: "dailySummary",
                title: "Daily Administrative Digest",
                desc: "Receive a daily summary of administrative activity.",
              },
              {
                id: "weeklyReport",
                title: "Weekly Analytics PDF Export",
                desc: "Automatically send high-level PDF charts to designated department heads.",
              },
            ].map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between rounded-xl border border-slate-100 p-4 transition hover:bg-slate-50"
              >
                <div>
                  <p className="text-sm font-bold text-slate-800">{item.title}</p>
                  <p className="mt-0.5 text-xs text-slate-500">{item.desc}</p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setNotifSettings({
                      ...notifSettings,
                      [item.id]: !notifSettings[item.id],
                    })
                  }
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors ${
                    notifSettings[item.id] ? "bg-blue-600" : "bg-slate-300"
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-md transition-transform ${
                      notifSettings[item.id]
                        ? "translate-x-5"
                        : "translate-x-0.5"
                    }`}
                  />
                </button>
              </div>
            ))}

            <div className="flex justify-end pt-4">
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-blue-800"
              >
                <Save className="h-4 w-4" />
                Save Notification Settings
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Tab 3: Access & Security */}
      {activeTab === "access" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-bold text-slate-900">
            Authentication, OTP & Role Policies
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Enforce security safeguards, session policies, and citizen identity verification.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              showToast("Security policies updated!");
            }}
            className="mt-6 space-y-5"
          >
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-700">
                  Default Registration Role
                </label>
                <select
                  value={accessSettings.defaultRole}
                  onChange={(e) =>
                    setAccessSettings({
                      ...accessSettings,
                      defaultRole: e.target.value,
                    })
                  }
                  className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                >
                  <option value="citizen">Citizen (Standard Access)</option>
                  <option value="dept_officer">Department Officer (Restricted)</option>
                </select>
              </div>

              <div>
                <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-700">
                  Inactivity Session Timeout
                </label>
                <select
                  value={accessSettings.sessionTimeout}
                  onChange={(e) =>
                    setAccessSettings({
                      ...accessSettings,
                      sessionTimeout: e.target.value,
                    })
                  }
                  className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                >
                  <option>1 Hour</option>
                  <option>4 Hours</option>
                  <option>8 Hours</option>
                  <option>24 Hours</option>
                </select>
              </div>
            </div>

            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between rounded-xl border border-slate-100 p-4">
                <div>
                  <p className="text-sm font-bold text-slate-800">
                    Mandatory Aadhaar / DigiLocker Verification
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Requires citizen e-KYC before scheme applications can be submitted.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setAccessSettings({
                      ...accessSettings,
                      requireAadhaarVerify: !accessSettings.requireAadhaarVerify,
                    })
                  }
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors ${
                    accessSettings.requireAadhaarVerify
                      ? "bg-blue-600"
                      : "bg-slate-300"
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-md transition-transform ${
                      accessSettings.requireAadhaarVerify
                        ? "translate-x-5"
                        : "translate-x-0.5"
                    }`}
                  />
                </button>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-slate-100 p-4">
                <div>
                  <p className="text-sm font-bold text-slate-800">
                    2-Factor OTP Verification for Admin Accounts
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Requires time-based OTP or SMS code for all administrative logins.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setAccessSettings({
                      ...accessSettings,
                      twoFactorEnforced: !accessSettings.twoFactorEnforced,
                    })
                  }
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors ${
                    accessSettings.twoFactorEnforced
                      ? "bg-blue-600"
                      : "bg-slate-300"
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-md transition-transform ${
                      accessSettings.twoFactorEnforced
                        ? "translate-x-5"
                        : "translate-x-0.5"
                    }`}
                  />
                </button>
              </div>
            </div>

            <div className="flex justify-end pt-4">
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-blue-800"
              >
                <Save className="h-4 w-4" />
                Save Access Policies
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Tab 4: System Status */}
      {activeTab === "system" && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              {
                label: "App Core Version",
                value: "v2.4.0 (GovTech Build)",
                sub: "Latest release",
                icon: Server,
                color: "text-blue-600 bg-blue-50",
              },
              {
                label: "Database Cluster",
                value: "Connected (Healthy)",
                sub: "99.98% Uptime",
                icon: Database,
                color: "text-emerald-600 bg-emerald-50",
              },
              {
                label: "AI Inference Engine",
                value: "Operational (Online)",
                sub: "JanSahayak LLM API active",
                icon: ShieldCheck,
                color: "text-indigo-600 bg-indigo-50",
              },
              {
                label: "Encrypted Backup",
                value: "Completed 2h ago",
                sub: "NIC Cloud Storage",
                icon: RefreshCcw,
                color: "text-purple-600 bg-purple-50",
              },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">
                    {stat.label}
                  </span>
                  <div
                    className={`flex h-9 w-9 items-center justify-center rounded-xl ${stat.color}`}
                  >
                    <stat.icon className="h-4 w-4" />
                  </div>
                </div>
                <p className="mt-2 text-base font-bold text-slate-900">
                  {stat.value}
                </p>
                <p className="mt-0.5 text-xs text-slate-400">{stat.sub}</p>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="text-base font-bold text-slate-900">
              Maintenance Utilities
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Administrative tools for cache clearing, log downloads, and diagnostics.
            </p>

            <div className="mt-5 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => showToast("Local cache refreshed successfully!")}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 shadow-sm transition hover:bg-slate-50"
              >
                <RefreshCcw className="h-4 w-4 text-blue-600" />
                Clear Local Cache
              </button>

              <button
                type="button"
                onClick={() => showToast("Audit logs exported to download queue.")}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 shadow-sm transition hover:bg-slate-50"
              >
                <Download className="h-4 w-4 text-emerald-600" />
                Download System Audit Logs
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminSettingsPage;

