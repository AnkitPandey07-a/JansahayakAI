import {
  AlertTriangle,
  Bell,
  BellRing,
  CalendarDays,
  Check,
  CheckCheck,
  CircleAlert,
  Clock3,
  FileText,
  RefreshCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";

const NOTIFICATIONS_STORAGE_KEY = "janshayak_notifications";

const initialNotifications = [];

const notificationFilters = [
  { value: "all", label: "All Notifications" },
  { value: "scheme", label: "Schemes" },
  { value: "document", label: "Documents" },
  { value: "reminder", label: "Reminders" },
  { value: "warning", label: "Warnings" },
];

function getSavedNotifications() {
  try {
    const stored = localStorage.getItem(NOTIFICATIONS_STORAGE_KEY);

    if (stored === null) {
      return initialNotifications;
    }

    const parsed = JSON.parse(stored);

    return Array.isArray(parsed) ? parsed : initialNotifications;
  } catch (error) {
    console.error("Failed to load notifications:", error);
    return initialNotifications;
  }
}

function saveNotifications(notifications) {
  try {
    localStorage.setItem(
      NOTIFICATIONS_STORAGE_KEY,
      JSON.stringify(notifications),
    );
  } catch (error) {
    console.error("Failed to save notifications:", error);
  }
}

function NotificationsPage() {
  const [notifications, setNotifications] = useState(
    getSavedNotifications,
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [readFilter, setReadFilter] = useState("all");
  const [selectedNotification, setSelectedNotification] = useState(null);

  /*
   * Persist notifications whenever they change.
   */
  useEffect(() => {
    saveNotifications(notifications);
  }, [notifications]);

  const filteredNotifications = useMemo(() => {
    const normalizedSearch = searchQuery.trim().toLowerCase();

    return notifications.filter((notification) => {
      const matchesSearch =
        !normalizedSearch ||
        notification.title.toLowerCase().includes(normalizedSearch) ||
        notification.message.toLowerCase().includes(normalizedSearch);

      const matchesType =
        typeFilter === "all" || notification.type === typeFilter;

      const matchesRead =
        readFilter === "all" ||
        (readFilter === "unread" && !notification.isRead) ||
        (readFilter === "read" && notification.isRead);

      return matchesSearch && matchesType && matchesRead;
    });
  }, [notifications, readFilter, searchQuery, typeFilter]);

  const unreadCount = notifications.filter(
    (notification) => !notification.isRead,
  ).length;

  const reminderCount = notifications.filter(
    (notification) => notification.type === "reminder",
  ).length;

  const warningCount = notifications.filter(
    (notification) => notification.type === "warning",
  ).length;

  const groupedNotifications = useMemo(() => {
    return filteredNotifications.reduce((groups, notification) => {
      if (!groups[notification.dateGroup]) {
        groups[notification.dateGroup] = [];
      }

      groups[notification.dateGroup].push(notification);

      return groups;
    }, {});
  }, [filteredNotifications]);

  const markAsRead = (notificationId) => {
    setNotifications((current) =>
      current.map((notification) =>
        notification.id === notificationId
          ? { ...notification, isRead: true }
          : notification,
      ),
    );
  };

  const toggleRead = (notificationId) => {
    setNotifications((current) =>
      current.map((notification) =>
        notification.id === notificationId
          ? {
              ...notification,
              isRead: !notification.isRead,
            }
          : notification,
      ),
    );
  };

  const markAllAsRead = () => {
    setNotifications((current) =>
      current.map((notification) => ({
        ...notification,
        isRead: true,
      })),
    );
  };

  const deleteNotification = (notificationId) => {
    setNotifications((current) =>
      current.filter(
        (notification) => notification.id !== notificationId,
      ),
    );

    setSelectedNotification(null);
  };

  const clearAll = () => {
    setNotifications([]);
    setSelectedNotification(null);
  };

  const resetFilters = () => {
    setSearchQuery("");
    setTypeFilter("all");
    setReadFilter("all");
  };

  const openNotification = (notification) => {
    markAsRead(notification.id);

    setSelectedNotification({
      ...notification,
      isRead: true,
    });
  };

  return (
    <div className="mx-auto max-w-[1500px]">
      <section className="overflow-hidden rounded-3xl bg-gradient-to-r from-[#0b3473] via-[#1451a4] to-[#246fd3] p-6 text-white shadow-lg shadow-blue-900/10 sm:p-8">
        <div className="grid gap-7 xl:grid-cols-[minmax(0,1fr)_340px] xl:items-center">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-blue-50">
              <BellRing className="h-4 w-4" />
              Updates and reminders
            </div>

            <h1 className="mt-4 text-3xl font-bold sm:text-4xl">
              Notifications & Reminders
            </h1>

            <p className="mt-3 max-w-3xl text-sm leading-7 text-blue-100 sm:text-base">
              Stay informed about scheme recommendations, document verification
              and important deadlines.
            </p>
          </div>

          <div className="rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-bold">
                  Notification summary
                </p>

                <p className="mt-1 text-xs text-blue-100">
                  Latest citizen updates
                </p>
              </div>

              <span className="text-3xl font-bold">
                {notifications.length}
              </span>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2">
              <div className="rounded-xl bg-white/10 p-3 text-center">
                <p className="text-lg font-bold">{unreadCount}</p>
                <p className="mt-1 text-[10px] text-blue-100">
                  Unread
                </p>
              </div>

              <div className="rounded-xl bg-white/10 p-3 text-center">
                <p className="text-lg font-bold">{reminderCount}</p>
                <p className="mt-1 text-[10px] text-blue-100">
                  Reminders
                </p>
              </div>

              <div className="rounded-xl bg-white/10 p-3 text-center">
                <p className="text-lg font-bold">{warningCount}</p>
                <p className="mt-1 text-[10px] text-blue-100">
                  Warnings
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          title="Total Notifications"
          value={notifications.length}
          description="All citizen alerts and updates"
          icon={Bell}
          iconClass="bg-blue-50 text-blue-700"
        />

        <SummaryCard
          title="Unread"
          value={unreadCount}
          description="Notifications requiring attention"
          icon={BellRing}
          iconClass="bg-violet-50 text-violet-700"
        />

        <SummaryCard
          title="Reminders"
          value={reminderCount}
          description="Upcoming application deadlines"
          icon={CalendarDays}
          iconClass="bg-orange-50 text-orange-700"
        />

        <SummaryCard
          title="Warnings"
          value={warningCount}
          description="Documents or actions requiring review"
          icon={AlertTriangle}
          iconClass="bg-red-50 text-red-700"
        />
      </section>

      <section className="mt-6 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="grid gap-4 xl:grid-cols-[minmax(260px,1fr)_210px_190px_auto_auto]">
          <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50 px-4 focus-within:border-blue-500 focus-within:ring-4 focus-within:ring-blue-100">
            <Search className="h-4 w-4 shrink-0 text-slate-400" />

            <input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search notifications..."
              className="w-full bg-transparent px-3 py-3 text-sm text-slate-800 outline-none"
            />
          </div>

          <select
            value={typeFilter}
            onChange={(event) => setTypeFilter(event.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 outline-none focus:border-blue-500"
          >
            {notificationFilters.map((filter) => (
              <option key={filter.value} value={filter.value}>
                {filter.label}
              </option>
            ))}
          </select>

          <select
            value={readFilter}
            onChange={(event) => setReadFilter(event.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 outline-none focus:border-blue-500"
          >
            <option value="all">All Status</option>
            <option value="unread">Unread</option>
            <option value="read">Read</option>
          </select>

          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
          >
            <RefreshCcw className="h-4 w-4" />
            Reset
          </button>

          <button
            type="button"
            onClick={markAllAsRead}
            disabled={unreadCount === 0}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-3 text-sm font-bold text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            <CheckCheck className="h-4 w-4" />
            Mark All Read
          </button>
        </div>
      </section>

      <section className="mt-6">
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              Recent notifications
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              {filteredNotifications.length} notifications found
            </p>
          </div>

          {notifications.length > 0 && (
            <button
              type="button"
              onClick={clearAll}
              className="inline-flex items-center gap-2 self-start rounded-xl border border-red-200 px-4 py-2.5 text-sm font-bold text-red-600 transition hover:bg-red-50"
            >
              <Trash2 className="h-4 w-4" />
              Clear All
            </button>
          )}
        </div>

        {filteredNotifications.length > 0 ? (
          <div className="space-y-6">
            {["Today", "Yesterday", "Earlier"].map((groupName) => {
              const group = groupedNotifications[groupName];

              if (!group?.length) {
                return null;
              }

              return (
                <div key={groupName}>
                  <h3 className="mb-3 text-xs font-bold uppercase tracking-[0.14em] text-slate-400">
                    {groupName}
                  </h3>

                  <div className="space-y-3">
                    {group.map((notification) => (
                      <NotificationCard
                        key={notification.id}
                        notification={notification}
                        onOpen={() => openNotification(notification)}
                        onToggleRead={() =>
                          toggleRead(notification.id)
                        }
                        onDelete={() =>
                          deleteNotification(notification.id)
                        }
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
            <Bell className="mx-auto h-12 w-12 text-slate-300" />

            <h2 className="mt-4 text-xl font-bold text-slate-900">
              No notifications found
            </h2>

            <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-500">
              No notification matches the selected search and filters.
            </p>

            <button
              type="button"
              onClick={resetFilters}
              className="mt-5 rounded-xl bg-blue-700 px-5 py-3 text-sm font-bold text-white hover:bg-blue-800"
            >
              Reset Filters
            </button>
          </div>
        )}
      </section>

      <section className="mt-6 flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />

        <p className="text-sm leading-6 text-emerald-800">
          Notification data is currently stored in browser storage.
          Backend integration will provide official alerts and scheduled
          reminders.
        </p>
      </section>

      {selectedNotification && (
        <NotificationDetailsModal
          notification={selectedNotification}
          onClose={() => setSelectedNotification(null)}
          onDelete={() =>
            deleteNotification(selectedNotification.id)
          }
        />
      )}
    </div>
  );
}

function NotificationCard({
  notification,
  onOpen,
  onToggleRead,
  onDelete,
}) {
  const typeStyles = {
    scheme: {
      icon: Sparkles,
      iconClass: "bg-violet-50 text-violet-700",
      borderClass: "border-violet-200",
    },
    document: {
      icon: FileText,
      iconClass: "bg-emerald-50 text-emerald-700",
      borderClass: "border-emerald-200",
    },
    reminder: {
      icon: CalendarDays,
      iconClass: "bg-orange-50 text-orange-700",
      borderClass: "border-orange-200",
    },
    warning: {
      icon: AlertTriangle,
      iconClass: "bg-red-50 text-red-700",
      borderClass: "border-red-200",
    },
    profile: {
      icon: CircleAlert,
      iconClass: "bg-amber-50 text-amber-700",
      borderClass: "border-amber-200",
    },
  };

  const style =
    typeStyles[notification.type] || typeStyles.scheme;

  const NotificationIcon = style.icon;

  return (
    <article
      className={`rounded-2xl border bg-white p-4 shadow-sm transition hover:shadow-md sm:p-5 ${
        notification.isRead
          ? "border-slate-200"
          : `${style.borderClass} ring-1 ring-blue-50`
      }`}
    >
      <div className="flex items-start gap-4">
        <button
          type="button"
          onClick={onOpen}
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${style.iconClass}`}
        >
          <NotificationIcon className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={onOpen}
          className="min-w-0 flex-1 text-left"
        >
          <div className="flex flex-wrap items-center gap-2">
            <h2
              className={`text-sm ${
                notification.isRead
                  ? "font-semibold text-slate-700"
                  : "font-bold text-slate-900"
              }`}
            >
              {notification.title}
            </h2>

            {!notification.isRead && (
              <span className="h-2 w-2 rounded-full bg-blue-600" />
            )}
          </div>

          <p className="mt-2 text-sm leading-6 text-slate-500">
            {notification.message}
          </p>

          <div className="mt-3 flex items-center gap-2 text-xs text-slate-400">
            <Clock3 className="h-3.5 w-3.5" />
            {notification.time}
          </div>
        </button>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={onToggleRead}
            aria-label={
              notification.isRead
                ? "Mark as unread"
                : "Mark as read"
            }
            className="rounded-lg p-2 text-slate-400 transition hover:bg-blue-50 hover:text-blue-700"
          >
            {notification.isRead ? (
              <Bell className="h-4 w-4" />
            ) : (
              <Check className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={onDelete}
            aria-label="Delete notification"
            className="rounded-lg p-2 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>
    </article>
  );
}

function NotificationDetailsModal({
  notification,
  onClose,
  onDelete,
}) {
  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
      <button
        type="button"
        onClick={onClose}
        aria-label="Close notification details"
        className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm"
      />

      <section className="relative w-full max-w-xl rounded-3xl bg-white shadow-2xl">
        <header className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-5 sm:px-7">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-blue-700">
              Notification
            </p>

            <h2 className="mt-2 text-xl font-bold text-slate-900">
              {notification.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 p-2 text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="p-5 sm:p-7">
          <div className="rounded-2xl bg-slate-50 p-5">
            <p className="text-sm leading-7 text-slate-700">
              {notification.message}
            </p>

            <div className="mt-4 flex items-center gap-2 text-xs text-slate-400">
              <Clock3 className="h-4 w-4" />
              {notification.time}
            </div>
          </div>

          <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onDelete}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 px-5 py-3 text-sm font-bold text-red-600 hover:bg-red-50"
            >
              <Trash2 className="h-4 w-4" />
              Delete
            </button>

            <Link
              to={notification.actionPath}
              onClick={onClose}
              className="inline-flex items-center justify-center rounded-xl bg-blue-700 px-5 py-3 text-sm font-bold text-white hover:bg-blue-800"
            >
              {notification.actionLabel}
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

function SummaryCard({
  title,
  value,
  description,
  icon: Icon,
  iconClass,
}) {
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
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

      <p className="mt-3 text-xs leading-5 text-slate-500">
        {description}
      </p>
    </article>
  );
}

export default NotificationsPage;