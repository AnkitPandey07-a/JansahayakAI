import { HandHeart } from "lucide-react";

function Logo({ compact = false }) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-orange-400 via-white to-green-500 shadow-sm">
        <HandHeart className="h-6 w-6 text-blue-700" />
      </div>

      <div>
        <div className="flex items-center gap-2">
          <span className="text-xl font-bold tracking-tight text-slate-900">
            Jan<span className="text-emerald-600">Sahayak</span>
          </span>

          <span className="rounded bg-blue-50 px-1.5 py-0.5 text-xs font-bold text-blue-700">
            AI
          </span>
        </div>

        {!compact && (
          <p className="text-xs font-medium text-slate-500">
            Smart Citizen Assistance
          </p>
        )}
      </div>
    </div>
  );
}

export default Logo;
