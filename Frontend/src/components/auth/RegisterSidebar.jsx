import {
  BadgeCheck,
  CircleHelp,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

import Logo from "../common/Logo";

const features = [
  {
    icon: Sparkles,
    title: "Personalized Assistance",
    description: "Get scheme recommendations based on your profile.",
  },
  {
    icon: ShieldCheck,
    title: "Secure & Confidential",
    description: "Your personal information remains protected.",
  },
];

function RegisterSidebar() {
  return (
    <aside className="hidden bg-gradient-to-b from-blue-50/60 via-slate-50/40 to-emerald-50/20 p-8 lg:flex lg:flex-col border-r border-slate-100 relative overflow-hidden">
      {/* Subtle grid background mask */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#e2e8f0_1px,transparent_1px),linear-gradient(to_bottom,#e2e8f0_1px,transparent_1px)] bg-[size:3rem_3rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)] opacity-30 pointer-events-none" />

      <Logo />

      <div className="relative mt-12 z-10">
        <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
          Citizen registration
        </p>

        <h1 className="mt-2 text-3xl font-extrabold leading-tight tracking-tight text-slate-900">
          Create your
          <span className="block mt-0.5 bg-gradient-to-r from-blue-700 to-indigo-600 bg-clip-text text-transparent">
            JanSahayak AI account
          </span>
        </h1>

        <p className="mt-4 text-sm leading-relaxed text-slate-600">
          Join citizens accessing trusted government services and personalized
          assistance.
        </p>
      </div>

      <div className="mt-8 space-y-3 z-10">
        {features.map(({ icon: Icon, title, description }) => (
          <div
            key={title}
            className="flex gap-4 rounded-2xl border border-slate-100 bg-white/60 p-4 shadow-[0_4px_20px_rgba(0,0,0,0.01)] backdrop-blur-md transition-all duration-300 hover:bg-white hover:shadow-[0_8px_30px_rgba(0,0,0,0.04)] hover:border-slate-200/60 hover:-translate-y-0.5"
          >
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50/80 text-blue-700 border border-blue-100/50 shadow-sm">
              <Icon className="h-5 w-5" />
            </div>

            <div>
              <h2 className="text-sm font-bold text-slate-900">
                {title}
              </h2>

              <p className="mt-1 text-xs leading-normal text-slate-500">
                {description}
              </p>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-auto rounded-2xl border border-blue-100/80 bg-white/80 p-5 shadow-sm backdrop-blur-sm z-10 transition-all duration-300 hover:shadow-md hover:border-blue-200">
        <div className="flex items-center gap-3.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700 shadow-inner">
            <CircleHelp className="h-5.5 w-5.5" />
          </div>

          <div>
            <p className="text-sm font-bold text-slate-900">
              Need help?
            </p>

            <p className="mt-0.5 text-xs text-slate-500 leading-tight">
              Our support team is here to assist you.
            </p>
          </div>
        </div>

        <button
          type="button"
          className="mt-4 flex items-center justify-center gap-2 rounded-xl bg-blue-50/80 hover:bg-blue-100/80 text-blue-700 px-4 py-2.5 text-xs font-bold w-full transition-colors cursor-pointer"
        >
          <BadgeCheck className="h-4.5 w-4.5" />
          Open Help Center
        </button>
      </div>
    </aside>
  );
}

export default RegisterSidebar;