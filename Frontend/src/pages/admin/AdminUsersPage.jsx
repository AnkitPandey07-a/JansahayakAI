import { useState, useMemo } from "react";
import {
  Users,
  Search,
  Plus,
  X,
  ChevronDown,
  Edit2,
  ShieldAlert,
  ShieldCheck,
  Eye,
  Filter,
} from "lucide-react";

const usersData = [];

const ROLE_CONFIG = {
  super_admin: { label: "Super Admin", classes: "bg-red-100 text-red-700 border border-red-200" },
  dept_admin: { label: "Dept Admin", classes: "bg-blue-100 text-blue-700 border border-blue-200" },
  grievance_officer: { label: "Grievance Officer", classes: "bg-amber-100 text-amber-700 border border-amber-200" },
  content_admin: { label: "Content Admin", classes: "bg-violet-100 text-violet-700 border border-violet-200" },
  citizen: { label: "Citizen", classes: "bg-slate-100 text-slate-600 border border-slate-200" },
};

const DEPARTMENTS = [
  "All Departments",
  "Department of Social Justice",
  "Ministry of Health",
  "Ministry of Agriculture",
  "Ministry of Skill Development",
  "Ministry of Finance",
  "Ministry of Education",
];

const PERMISSIONS_BY_ROLE = {
  super_admin: ["Full system access", "User management", "Scheme management", "Analytics access", "System settings", "Grievance management"],
  dept_admin: ["Department scheme management", "Grievance management", "Department analytics"],
  grievance_officer: ["Grievance review & resolution", "Citizen communication"],
  content_admin: ["Scheme content management", "Document management", "FAQ management"],
  citizen: ["Scheme discovery & eligibility", "File grievances"],
};

function getInitials(name) {
  return name.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase();
}

function RoleBadge({ role }) {
  const cfg = ROLE_CONFIG[role] || ROLE_CONFIG.citizen;
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${cfg.classes}`}>
      {cfg.label}
    </span>
  );
}

function StatusDot({ status }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`w-2 h-2 rounded-full ${status === "Active" ? "bg-emerald-500" : "bg-red-500"}`} />
      <span className={`text-sm font-medium ${status === "Active" ? "text-emerald-700" : "text-red-600"}`}>{status}</span>
    </span>
  );
}

export default function AdminUsersPage() {
  const [users, setUsers] = useState(usersData);
  const [activeTab, setActiveTab] = useState("all");
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [stateFilter, setStateFilter] = useState("");
  const [selectedUser, setSelectedUser] = useState(null);
  const [editRole, setEditRole] = useState("");
  const [editDept, setEditDept] = useState("");
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newUser, setNewUser] = useState({ name: "", email: "", phone: "", role: "citizen", department: "" });

  const adminRoles = ["super_admin", "dept_admin", "grievance_officer", "content_admin"];

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      const matchTab =
        activeTab === "all" ||
        (activeTab === "admins" && adminRoles.includes(u.role)) ||
        (activeTab === "citizens" && u.role === "citizen");
      const matchSearch =
        !search ||
        u.name.toLowerCase().includes(search.toLowerCase()) ||
        u.email.toLowerCase().includes(search.toLowerCase());
      const matchRole = !roleFilter || u.role === roleFilter;
      const matchStatus = !statusFilter || u.status === statusFilter;
      const matchState = !stateFilter || u.state === stateFilter;
      return matchTab && matchSearch && matchRole && matchStatus && matchState;
    });
  }, [users, activeTab, search, roleFilter, statusFilter, stateFilter]);

  const stats = useMemo(() => ({
    total: users.length,
    adminStaff: users.filter((u) => adminRoles.includes(u.role)).length,
    activeCitizens: users.filter((u) => u.role === "citizen" && u.status === "Active").length,
    suspended: users.filter((u) => u.status === "Suspended").length,
  }), [users]);

  const allStates = [...new Set(users.map((u) => u.state))].sort();

  function openEditModal(user) {
    setSelectedUser(user);
    setEditRole(user.role);
    setEditDept(user.department);
  }

  function saveRoleChange() {
    setUsers((prev) =>
      prev.map((u) =>
        u.id === selectedUser.id ? { ...u, role: editRole, department: editDept } : u
      )
    );
    setSelectedUser(null);
  }

  function toggleStatus(userId) {
    setUsers((prev) =>
      prev.map((u) =>
        u.id === userId
          ? { ...u, status: u.status === "Active" ? "Suspended" : "Active" }
          : u
      )
    );
  }

  function handleSendInvitation() {
    alert("Invitation sent!");
    setIsAddModalOpen(false);
    setNewUser({ name: "", email: "", phone: "", role: "citizen", department: "" });
  }

  const isAdminRole = (role) => adminRoles.includes(role);

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Users className="h-7 w-7 text-red-600" />
            User & Role Management
          </h1>
          <p className="text-slate-500 text-sm mt-1">Manage user accounts, roles, and permissions across the portal</p>
        </div>
        <button
          onClick={() => setIsAddModalOpen(true)}
          className="inline-flex items-center gap-2 bg-red-600 hover:bg-red-700 text-white px-4 py-2.5 rounded-xl font-medium text-sm transition-colors shadow-sm"
        >
          <Plus className="h-4 w-4" />
          Add Admin User
        </button>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Total Users", value: stats.total, color: "blue" },
          { label: "Admin Staff", value: stats.adminStaff, color: "red" },
          { label: "Active Citizens", value: stats.activeCitizens, color: "emerald" },
          { label: "Suspended", value: stats.suspended, color: "amber" },
        ].map((s) => (
          <div key={s.label} className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
            <p className="text-sm text-slate-500">{s.label}</p>
            <p className={`text-3xl font-bold mt-1 text-${s.color}-600`}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-slate-100 rounded-xl p-1 w-fit">
        {[
          { id: "all", label: "All Users" },
          { id: "admins", label: "Admins & Officers" },
          { id: "citizens", label: "Citizens" },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              activeTab === tab.id
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Search + Filters */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
        <div className="flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search by name or email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400"
            />
          </div>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="px-3 py-2 border border-slate-200 rounded-lg text-sm text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          >
            <option value="">All Roles</option>
            {Object.entries(ROLE_CONFIG).map(([k, v]) => (
              <option key={k} value={k}>{v.label}</option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 border border-slate-200 rounded-lg text-sm text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          >
            <option value="">All Status</option>
            <option value="Active">Active</option>
            <option value="Suspended">Suspended</option>
          </select>
          <select
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value)}
            className="px-3 py-2 border border-slate-200 rounded-lg text-sm text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          >
            <option value="">All States</option>
            {allStates.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50">
                {["User", "Role", "Department", "State", "Status", "Last Login", "Actions"].map((col) => (
                  <th key={col} className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-slate-400">
                    <Users className="h-10 w-10 mx-auto mb-2 opacity-30" />
                    <p>No users found matching your filters.</p>
                  </td>
                </tr>
              ) : (
                filteredUsers.map((user) => (
                  <tr key={user.id} className="hover:bg-slate-50 transition-colors">
                    {/* User */}
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                          {getInitials(user.name)}
                        </div>
                        <div>
                          <p className="font-medium text-slate-900">{user.name}</p>
                          <p className="text-xs text-slate-400">{user.email}</p>
                        </div>
                      </div>
                    </td>
                    {/* Role */}
                    <td className="px-4 py-3">
                      <RoleBadge role={user.role} />
                    </td>
                    {/* Department */}
                    <td className="px-4 py-3 text-slate-600 max-w-[160px] truncate">{user.department}</td>
                    {/* State */}
                    <td className="px-4 py-3 text-slate-600">{user.state}</td>
                    {/* Status */}
                    <td className="px-4 py-3">
                      <StatusDot status={user.status} />
                    </td>
                    {/* Last Login */}
                    <td className="px-4 py-3 text-slate-500">{user.lastLogin}</td>
                    {/* Actions */}
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => openEditModal(user)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 text-xs font-medium transition-colors"
                        >
                          <Edit2 className="h-3 w-3" />
                          Edit Role
                        </button>
                        <button
                          onClick={() => toggleStatus(user.id)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                            user.status === "Active"
                              ? "bg-red-50 text-red-600 hover:bg-red-100"
                              : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                          }`}
                        >
                          {user.status === "Active" ? (
                            <><ShieldAlert className="h-3 w-3" />Suspend</>
                          ) : (
                            <><ShieldCheck className="h-3 w-3" />Activate</>
                          )}
                        </button>
                        <button className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-50 text-slate-600 hover:bg-slate-100 text-xs font-medium transition-colors">
                          <Eye className="h-3 w-3" />
                          View Activity
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {filteredUsers.length > 0 && (
          <div className="px-4 py-3 border-t border-slate-100 text-xs text-slate-400">
            Showing {filteredUsers.length} of {users.length} users
          </div>
        )}
      </div>

      {/* Edit Role Modal */}
      {selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md border border-slate-200">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-5 border-b border-slate-100">
              <h2 className="text-lg font-semibold text-slate-900">Edit User Role</h2>
              <button onClick={() => setSelectedUser(null)} className="p-1.5 hover:bg-slate-100 rounded-lg">
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>
            {/* User Info */}
            <div className="p-5 border-b border-slate-100 flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white font-bold">
                {getInitials(selectedUser.name)}
              </div>
              <div>
                <p className="font-semibold text-slate-900">{selectedUser.name}</p>
                <p className="text-sm text-slate-500">{selectedUser.email}</p>
                <p className="text-xs text-slate-400 mt-0.5">{selectedUser.id}</p>
              </div>
            </div>
            {/* Form */}
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Role</label>
                <select
                  value={editRole}
                  onChange={(e) => setEditRole(e.target.value)}
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400"
                >
                  {Object.entries(ROLE_CONFIG).map(([k, v]) => (
                    <option key={k} value={k}>{v.label}</option>
                  ))}
                </select>
              </div>
              {isAdminRole(editRole) && (
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">Department</label>
                  <select
                    value={editDept}
                    onChange={(e) => setEditDept(e.target.value)}
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400"
                  >
                    {DEPARTMENTS.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
              )}
              {/* Permissions */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Permissions (based on role)</label>
                <div className="bg-slate-50 rounded-xl p-3 space-y-1.5">
                  {(PERMISSIONS_BY_ROLE[editRole] || []).map((perm) => (
                    <div key={perm} className="flex items-center gap-2 text-sm text-slate-600">
                      <span className="w-4 h-4 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center text-xs flex-shrink-0">✓</span>
                      {perm}
                    </div>
                  ))}
                </div>
              </div>
            </div>
            {/* Footer */}
            <div className="flex gap-3 p-5 border-t border-slate-100">
              <button
                onClick={() => setSelectedUser(null)}
                className="flex-1 px-4 py-2.5 border border-slate-200 text-slate-600 rounded-xl hover:bg-slate-50 text-sm font-medium transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={saveRoleChange}
                className="flex-1 px-4 py-2.5 bg-blue-700 hover:bg-blue-800 text-white rounded-xl text-sm font-medium transition-colors"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Admin User Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md border border-slate-200">
            <div className="flex items-center justify-between p-5 border-b border-slate-100">
              <h2 className="text-lg font-semibold text-slate-900">Add Admin User</h2>
              <button onClick={() => setIsAddModalOpen(false)} className="p-1.5 hover:bg-slate-100 rounded-lg">
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              {[
                { label: "Full Name", key: "name", placeholder: "e.g. Ravi Shankar" },
                { label: "Email", key: "email", placeholder: "e.g. ravi@gov.in" },
                { label: "Phone", key: "phone", placeholder: "10-digit mobile number" },
              ].map(({ label, key, placeholder }) => (
                <div key={key}>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">{label}</label>
                  <input
                    type="text"
                    placeholder={placeholder}
                    value={newUser[key]}
                    onChange={(e) => setNewUser((p) => ({ ...p, [key]: e.target.value }))}
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400"
                  />
                </div>
              ))}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Role</label>
                <select
                  value={newUser.role}
                  onChange={(e) => setNewUser((p) => ({ ...p, role: e.target.value }))}
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400"
                >
                  {Object.entries(ROLE_CONFIG).map(([k, v]) => (
                    <option key={k} value={k}>{v.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Department</label>
                <select
                  value={newUser.department}
                  onChange={(e) => setNewUser((p) => ({ ...p, department: e.target.value }))}
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400"
                >
                  <option value="">Select Department</option>
                  {DEPARTMENTS.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex gap-3 p-5 border-t border-slate-100">
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="flex-1 px-4 py-2.5 border border-slate-200 text-slate-600 rounded-xl hover:bg-slate-50 text-sm font-medium transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleSendInvitation}
                className="flex-1 px-4 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-xl text-sm font-medium transition-colors"
              >
                Send Invitation
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
