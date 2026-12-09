import {
  BadgeCheck,
  Globe2,
  Landmark,
  LockKeyhole,
  ShieldCheck,
} from "lucide-react";
import Logo from "../components/common/Logo";

const benefits = [
  {
    icon: ShieldCheck,
    title: "Secure & Private",
    description: "Your data is encrypted and always protected.",
  },
  {
    icon: Globe2,
    title: "Multi-language Support",
    description: "Use JanSahayak AI in your preferred language.",
  },
  {
    icon: BadgeCheck,
    title: "Official & Reliable",
    description: "Accurate information from trusted sources.",
  },
];

function AuthLayout({ children }) {
  return (
    <main className="min-h-screen bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-slate-50 via-slate-100 to-blue-50/30 p-3 sm:p-5 lg:p-8">
      <section className="mx-auto grid min-h-[calc(100vh-3rem)] max-w-7xl overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-[0_20px_50px_rgba(0,0,0,0.05)] lg:grid-cols-[380px_1fr]">
        <aside className="relative hidden overflow-hidden bg-gradient-to-b from-blue-50/60 via-sky-50/40 to-white/20 p-8 lg:flex lg:flex-col border-r border-slate-100">
          {/* Subtle grid background mask */}
          <div className="absolute inset-0 bg-[linear-gradient(to_right,#e2e8f0_1px,transparent_1px),linear-gradient(to_bottom,#e2e8f0_1px,transparent_1px)] bg-[size:3rem_3rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)] opacity-30 pointer-events-none" />

          <Logo />

          <div className="relative mt-12 z-10">
            <h1 className="max-w-xs text-3xl font-extrabold leading-tight tracking-tight text-slate-900">
              Welcome back!
              <span className="block mt-1 bg-gradient-to-r from-blue-700 to-indigo-600 bg-clip-text text-transparent">
                Sign in to your account
              </span>
            </h1>

            <p className="mt-4 max-w-xs text-sm leading-relaxed text-slate-600">
              Access government schemes, check eligibility and get personalized
              citizen assistance.
            </p>
          </div>

          {/* Premium graphic representing national heritage with modern abstract touches */}
          <div className="relative mt-10 flex min-h-48 items-end justify-center overflow-hidden rounded-3xl bg-gradient-to-b from-orange-50/50 via-white to-green-50/50 border border-slate-200/50 shadow-inner">
            <div className="absolute left-0 right-0 top-6 flex items-end justify-center gap-5 text-slate-300">
              <Landmark className="h-20 w-20 transition-transform duration-500 hover:scale-105 hover:text-slate-400" />
              <Landmark className="h-28 w-28 text-slate-400/80 transition-transform duration-500 hover:scale-105 hover:text-slate-500" />
              <Landmark className="h-24 w-24 transition-transform duration-500 hover:scale-105 hover:text-slate-400" />
            </div>

            {/* Premium national color stripes with soft blurs and layered transparency */}
            <div className="absolute bottom-7 left-0 h-4 w-full -rotate-2 bg-gradient-to-r from-orange-400 to-amber-500 opacity-90 shadow-md blur-[0.5px]" />
            <div className="absolute bottom-3.5 left-0 h-4 w-full rotate-1 bg-white opacity-95 shadow-sm blur-[0.5px]" />
            <div className="absolute bottom-0 left-0 h-4 w-full -rotate-1 bg-gradient-to-r from-emerald-500 to-green-600 opacity-90 shadow-md blur-[0.5px]" />
          </div>

          <div className="mt-8 space-y-3 z-10">
            {benefits.map(({ icon: Icon, title, description }) => (
              <div
                key={title}
                className="flex gap-4 rounded-2xl border border-slate-100 bg-white/60 p-4 shadow-[0_4px_20px_rgba(0,0,0,0.01)] backdrop-blur-md transition-all duration-300 hover:bg-white hover:shadow-[0_8px_30px_rgba(0,0,0,0.04)] hover:border-slate-200/60 hover:-translate-y-0.5"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50/80 text-blue-700 border border-blue-100/50 shadow-sm">
                  <Icon className="h-5 w-5" />
                </div>

                <div>
                  <h2 className="text-sm font-bold text-slate-900">{title}</h2>

                  <p className="mt-1 text-xs leading-normal text-slate-500">
                    {description}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-auto flex items-center gap-3.5 rounded-2xl bg-slate-50/80 border border-slate-100 p-4 z-10 backdrop-blur-sm">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-200/80 text-slate-600 shadow-inner">
              <LockKeyhole className="h-5 w-5" />
            </div>

            <div>
              <p className="text-xs font-bold text-slate-800">
                Secure citizen platform
              </p>

              <p className="mt-0.5 text-[11px] text-slate-500 leading-tight">
                Built with privacy and data security in mind.
              </p>
            </div>
          </div>
        </aside>

        <section className="flex min-h-[calc(100vh-3rem)] items-center justify-center px-6 py-12 sm:px-12 lg:px-16 bg-slate-50/20">
          <div className="w-full max-w-md">
            <div className="mb-8 lg:hidden">
              <Logo />
            </div>

            {children}
          </div>
        </section>
      </section>
    </main>
  );
}

export default AuthLayout;
