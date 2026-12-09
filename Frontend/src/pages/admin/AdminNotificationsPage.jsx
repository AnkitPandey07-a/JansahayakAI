import {
  Bell,
  BookOpen,
  Check,
  CheckCheck,
  CheckCircle2,
  Clock,
  Filter,
  MessageSquareWarning,
  Settings,
  ShieldAlert,
  Trash2,
  User,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";

const initialNotifications = [];

function AdminNotificationsPage() {
  const [notifications, setNotifications] = useState(initialNotifications);
  const [activeFilter, setActiveFilter] = useState("all");

  const unreadCount = useMemo(
    () => notifications.filter((item) => !item.read).length,
    [notifications]
  );

  const filteredNotifications = useMemo(() => {
    return notifications.filter((item) => {
      if (activeFilter === "unread") return !item.read;
      if (activeFilter === "grievance") return item.type === "grievance";
      if (activeFilter === "system") return item.type === "system";
      return true;
    });
  }, [notifications, activeFilter]);

  const handleMarkAsRead = (id) => {
    setNotifications((prev) =>
      prev.map((item) => (item.id === id ? { ...item, read: true } : item))
    );
  };

  const handleMarkAllAsRead = () => {
    setNotifications((prev) => prev.map((item) => ({ ...item, read: true })));
  };

  const handleDismiss = (id) => {
    setNotifications((prev) => prev.filter((item) => item.id !== id));
  };

  const handleClearAll = () => {
    if (window.confirm("Are you sure you want to clear all notifications?")) {
      setNotifications([]);
    }
  };

  const getTypeIcon = (type) => {
    switch (type) {
      case "grievance":
        return <MessageSquareWarning className="h-5 w-5 text-red-600" />;
      case "scheme":
        return <BookOpen className="h-5 w-5 text-emerald-600" />;
      case "user":
        return <User className="h-5 w-5 text-indigo-600" />;
      case "system":
      default:
        return <Settings className="h-5 w-5 text-slate-600" />;
    }
  };

  const getTypeBg = (type) => {
    switch (type) {
      case "grievance":
        return "bg-red-50 border-red-200";
      case "scheme":
        return "bg-emerald-50 border-emerald-200";
      case "user":
        return "bg-indigo-50 border-indigo-200";
      case "system":
      default:
        return "bg-slate-100 border-slate-200";
    }
  };

  return (
    <div className="mx-auto max-w-[1500px] space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
              System Notifications
            </h1>
            {unreadCount > 0 && (
              <span className="rounded-full bg-red-100 px-3 py-1 text-xs font-bold text-red-700">
                {unreadCount} Unread
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Real-time alerts and administrative activities
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={handleMarkAllAsRead}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-sm transition hover:bg-slate-50"
            >
              <CheckCheck className="h-4 w-4 text-blue-600" />
              Mark All as Read
            </button>
          )}

          {notifications.length > 0 && (
            <button
              type="button"
              onClick={handleClearAll}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-red-600 shadow-sm transition hover:bg-red-50"
            >
              <Trash2 className="h-4 w-4" />
              Clear All
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        {[
          { key: "all", label: "All Alerts", count: notifications.length },
          { key: "unread", label: "Unread", count: unreadCount },
          {
            key: "system",
            label: "System",
            count: notifications.filter((n) => n.type === "system").length,
          },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveFilter(tab.key)}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
              activeFilter === tab.key
                ? "bg-slate-900 text-white shadow"
                : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
            }`}
          >
            <span>{tab.label}</span>
            <span
              className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                activeFilter === tab.key
                  ? "bg-white/20 text-white"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      {/* Notification List */}
      <div className="space-y-3">
        {filteredNotifications.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-sm">
            <Bell className="mx-auto h-12 w-12 text-slate-300" />
            <h3 className="mt-4 text-base font-bold text-slate-800">
              No notifications found
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              You are all caught up! There are no updates under this filter.
            </p>
          </div>
        ) : (
          filteredNotifications.map((notification) => (
            <div
              key={notification.id}
              className={`group flex items-start gap-4 rounded-2xl border p-4 transition shadow-sm ${
                !notification.read
                  ? "border-blue-300 bg-blue-50/40 border-l-4 border-l-blue-600"
                  : "border-slate-200 bg-white hover:border-slate-300"
              }`}
            >
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${getTypeBg(
                  notification.type
                )}`}
              >
                {getTypeIcon(notification.type)}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h4
                    className={`text-sm ${
                      !notification.read
                        ? "font-bold text-slate-900"
                        : "font-semibold text-slate-800"
                    }`}
                  >
                    {notification.title}
                  </h4>

                  {notification.priority === "high" && (
                    <span className="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700">
                      Urgent
                    </span>
                  )}

                  {!notification.read && (
                    <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-bold text-blue-700">
                      New
                    </span>
                  )}
                </div>

                <p className="mt-1 text-xs leading-5 text-slate-600">
                  {notification.description}
                </p>

                <div className="mt-2 flex items-center gap-4 text-[11px] text-slate-400">
                  <span className="flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" />
                    {notification.time}
                  </span>
                  <span className="capitalize text-slate-500">
                    Category: {notification.type}
                  </span>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {!notification.read && (
                  <button
                    type="button"
                    onClick={() => handleMarkAsRead(notification.id)}
                    title="Mark as read"
                    className="rounded-lg p-1.5 text-slate-400 transition hover:bg-blue-100 hover:text-blue-700"
                  >
                    <Check className="h-4 w-4" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleDismiss(notification.id)}
                  title="Dismiss notification"
                  className="rounded-lg p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export default AdminNotificationsPage;

