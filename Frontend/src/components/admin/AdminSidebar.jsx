import { LogOut, ShieldCheck, X } from "lucide-react";
import { NavLink, useNavigate } from "react-router";

import { adminNavigation } from "../../constants/adminNavigation";
import { useAuth } from "../../context/AuthContext";
import Logo from "../common/Logo";

function AdminSidebar({ isOpen, onClose }) {
  const navigate = useNavigate();
  const { logout } = useAuth();

  const handleLogout = () => {
    logout();

    navigate("/login", {
      replace: true,
    });

    onClose?.();
  };

  return (
    <>
      {isOpen && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Close sidebar overlay"
          className="fixed inset-0 z-40 bg-slate-950/50 lg:hidden"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[272px] flex-col bg-[#061b3a] text-white shadow-2xl transition-transform duration-300 lg:translate-x-0 ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex min-h-20 items-center justify-between border-b border-white/10 px-5">
          <div className="[&_p]:text-slate-300 [&_span]:text-white">
            <Logo compact />
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close sidebar"
            className="rounded-lg p-2 text-slate-300 transition hover:bg-white/10 hover:text-white lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-4 py-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <p className="mb-1 px-3 text-[10px] font-bold uppercase tracking-[0.18em] text-red-400">
            Admin Portal
          </p>

          <div className="mb-3 px-3">
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2.5 py-1 text-[10px] font-bold text-amber-400">
              🛡 Admin Access
            </span>
          </div>

          <div className="space-y-1.5">
            {adminNavigation.map(({ label, path, icon: Icon, badge }) => (
              <NavLink
                key={path}
                to={path}
                onClick={onClose}
                className={({ isActive }) =>
                  `group flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-semibold transition ${
                    isActive
                      ? "bg-red-600 text-white shadow-lg shadow-red-950/30"
                      : "text-slate-300 hover:bg-white/10 hover:text-white"
                  }`
                }
              >
                <Icon className="h-[18px] w-[18px] shrink-0" />

                <span className="min-w-0 flex-1 truncate">{label}</span>

                {badge ? (
                  <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1.5 text-[10px] font-bold text-white">
                    {badge}
                  </span>
                ) : null}
              </NavLink>
            ))}
          </div>
        </nav>

        <div className="px-4 pb-4">
          <div className="mb-2 flex items-center gap-2 rounded-xl border border-white/10 px-3 py-2.5">
            <ShieldCheck className="h-4 w-4 shrink-0 text-red-400" />
            <span className="text-[11px] font-semibold text-slate-400">
              Admin Session Active
            </span>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="mt-1 flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-bold text-slate-300 transition hover:bg-red-500/10 hover:text-red-300"
          >
            <LogOut className="h-5 w-5" />
            Logout
          </button>
        </div>
      </aside>
    </>
  );
}

export default AdminSidebar;
