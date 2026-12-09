import { Eye, EyeOff, LockKeyhole } from "lucide-react";
import { useState } from "react";

function PasswordInput({
  id,
  label,
  value,
  onChange,
  placeholder = "Enter your password",
  error,
  autoComplete = "current-password",
}) {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <div className="group w-full">
      <label
        htmlFor={id}
        className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600 transition-colors duration-200 group-focus-within:text-blue-700"
      >
        {label}
      </label>

      <div
        className={`flex items-center rounded-xl border bg-white px-4 transition-all duration-200 focus-within:shadow-[0_4px_16px_rgba(59,130,246,0.04)] focus-within:ring-4 ${
          error
            ? "border-red-300 focus-within:border-red-500 focus-within:ring-red-100/50"
            : "border-slate-200 focus-within:border-blue-500 focus-within:ring-blue-100/50"
        }`}
      >
        <LockKeyhole className="h-5 w-5 shrink-0 text-slate-400 group-focus-within:text-blue-600 transition-colors duration-200" />

        <input
          id={id}
          name={id}
          type={showPassword ? "text" : "password"}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          autoComplete={autoComplete}
          className="w-full border-none bg-transparent px-3 py-3 text-sm text-slate-900 outline-none placeholder:text-slate-400/80"
        />

        <button
          type="button"
          onClick={() => setShowPassword((current) => !current)}
          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          aria-label={showPassword ? "Hide password" : "Show password"}
        >
          {showPassword ? (
            <EyeOff className="h-5 w-5" />
          ) : (
            <Eye className="h-5 w-5" />
          )}
        </button>
      </div>

      {error && (
        <p className="mt-1.5 text-xs font-semibold text-red-600 tracking-wide">
          {error}
        </p>
      )}
    </div>
  );
}

export default PasswordInput;
