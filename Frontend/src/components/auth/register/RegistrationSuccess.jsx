import { CheckCircle2, LogIn, Sparkles } from "lucide-react";
import { Link } from "react-router";

function RegistrationSuccess({ fullName }) {
  return (
    <div className="mt-12 text-center animate-fade-in">
      {/* Premium success badge */}
      <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-full bg-gradient-to-br from-emerald-50 to-emerald-100/50 text-emerald-600 border border-emerald-200/60 shadow-[0_10px_30px_rgba(16,185,129,0.12)]">
        <CheckCircle2 className="h-12 w-12 stroke-[1.5]" />
      </div>

      <p className="mt-6 text-xs font-bold uppercase tracking-wider text-emerald-700">
        Registration successful
      </p>

      <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">
        Welcome, {fullName}
      </h1>

      <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-slate-500">
        Your JanSahayak AI account has been created successfully. You can now
        sign in and access personalized government scheme assistance.
      </p>

      <div className="mx-auto mt-8 max-w-md rounded-2xl border border-blue-100 bg-gradient-to-br from-blue-50/70 to-indigo-50/30 p-5 text-left shadow-[0_4px_20px_rgba(59,130,246,0.01)]">
        <div className="flex items-start gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-blue-700 shadow-sm border border-slate-100">
            <Sparkles className="h-5 w-5 text-blue-600" />
          </div>

          <div>
            <h2 className="text-sm font-bold text-slate-900">
              What happens next?
            </h2>

            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Sign in to complete your profile, explore government schemes and
              start using the AI citizen assistant.
            </p>
          </div>
        </div>
      </div>

      <Link
        to="/login"
        className="mt-8 inline-flex items-center justify-center gap-2.5 rounded-xl bg-gradient-to-r from-blue-700 to-indigo-600 px-8 py-3.5 text-sm font-bold text-white shadow-lg shadow-blue-700/20 hover:from-blue-800 hover:to-indigo-700 transition-all duration-200 active:scale-[0.99] cursor-pointer"
      >
        <LogIn className="h-4.5 w-4.5" />
        Continue to Login
      </Link>
    </div>
  );
}

export default RegistrationSuccess;