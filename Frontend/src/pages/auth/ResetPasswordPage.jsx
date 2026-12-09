import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  LoaderCircle,
  LockKeyhole,
  ShieldCheck,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router";

function ResetPasswordPage() {
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isUpdated, setIsUpdated] = useState(false);
  const [error, setError] = useState("");

  const passwordChecks = useMemo(
    () => ({
      minimumLength: newPassword.length >= 8,
      uppercase: /[A-Z]/.test(newPassword),
      lowercase: /[a-z]/.test(newPassword),
      number: /\d/.test(newPassword),
      specialCharacter: /[^A-Za-z0-9]/.test(newPassword),
    }),
    [newPassword],
  );

  const isStrongPassword = Object.values(passwordChecks).every(Boolean);
  const passwordsMatch =
    newPassword.length > 0 && newPassword === confirmPassword;

  const handleSubmit = (event) => {
    event.preventDefault();

    if (!isStrongPassword) {
      setError("Password does not meet all security requirements.");
      return;
    }

    if (!passwordsMatch) {
      setError("New password and confirm password do not match.");
      return;
    }

    setError("");
    setIsUpdating(true);

    window.setTimeout(() => {
      setIsUpdating(false);
      setIsUpdated(true);
    }, 1000);
  };

  return (
    <main className="min-h-screen bg-[#f4f7fb]">
      <div className="grid min-h-screen lg:grid-cols-[1.05fr_0.95fr]">
        <section className="hidden bg-gradient-to-br from-[#061b3a] via-[#0b3473] to-[#1763bd] p-12 text-white lg:flex lg:flex-col lg:justify-between">
          <div>
            <div className="inline-flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-blue-700">
                <ShieldCheck className="h-7 w-7" />
              </div>

              <div>
                <h1 className="text-xl font-bold">JanSahayak AI</h1>

                <p className="mt-1 text-xs text-blue-100">
                  Citizen Assistance Platform
                </p>
              </div>
            </div>

            <div className="mt-24 max-w-xl">
              <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-blue-50">
                <LockKeyhole className="h-4 w-4" />
                Protected password update
              </span>

              <h2 className="mt-6 text-4xl font-bold leading-tight">
                Create a strong new password
              </h2>

              <p className="mt-5 text-base leading-8 text-blue-100">
                Use a unique password that you do not use for any other
                account.
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/10 p-5">
            <p className="text-sm leading-6 text-blue-50">
              Never share your password, OTP or password-reset link with
              anyone.
            </p>
          </div>
        </section>

        <section className="flex items-center justify-center px-5 py-10 sm:px-8">
          <div className="w-full max-w-md">
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xl shadow-slate-200/60 sm:p-8">
              {!isUpdated ? (
                <>
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-700">
                    <KeyRound className="h-7 w-7" />
                  </div>

                  <h1 className="mt-6 text-3xl font-bold text-slate-900">
                    Reset Password
                  </h1>

                  <p className="mt-3 text-sm leading-6 text-slate-500">
                    Create a secure password for your JanSahayak account.
                  </p>

                  <form onSubmit={handleSubmit} className="mt-7">
                    <PasswordInput
                      label="New Password"
                      value={newPassword}
                      onChange={(value) => {
                        setNewPassword(value);
                        setError("");
                      }}
                      showPassword={showNewPassword}
                      onToggle={() =>
                        setShowNewPassword((current) => !current)
                      }
                    />

                    <div className="mt-4 rounded-2xl bg-slate-50 p-4">
                      <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                        Password requirements
                      </p>

                      <div className="mt-3 grid gap-2 sm:grid-cols-2">
                        <PasswordCheck
                          passed={passwordChecks.minimumLength}
                          label="8 characters"
                        />

                        <PasswordCheck
                          passed={passwordChecks.uppercase}
                          label="Uppercase letter"
                        />

                        <PasswordCheck
                          passed={passwordChecks.lowercase}
                          label="Lowercase letter"
                        />

                        <PasswordCheck
                          passed={passwordChecks.number}
                          label="One number"
                        />

                        <PasswordCheck
                          passed={passwordChecks.specialCharacter}
                          label="Special character"
                        />
                      </div>
                    </div>

                    <div className="mt-5">
                      <PasswordInput
                        label="Confirm New Password"
                        value={confirmPassword}
                        onChange={(value) => {
                          setConfirmPassword(value);
                          setError("");
                        }}
                        showPassword={showConfirmPassword}
                        onToggle={() =>
                          setShowConfirmPassword((current) => !current)
                        }
                      />
                    </div>

                    {confirmPassword && (
                      <p
                        className={`mt-2 text-sm font-semibold ${
                          passwordsMatch
                            ? "text-emerald-600"
                            : "text-red-600"
                        }`}
                      >
                        {passwordsMatch
                          ? "Passwords match."
                          : "Passwords do not match."}
                      </p>
                    )}

                    {error && (
                      <p className="mt-3 text-sm font-semibold text-red-600">
                        {error}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={
                        !isStrongPassword ||
                        !passwordsMatch ||
                        isUpdating
                      }
                      className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-3.5 text-sm font-bold text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-slate-300"
                    >
                      {isUpdating ? (
                        <>
                          <LoaderCircle className="h-5 w-5 animate-spin" />
                          Updating Password
                        </>
                      ) : (
                        "Update Password"
                      )}
                    </button>
                  </form>
                </>
              ) : (
                <div className="text-center">
                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
                    <CheckCircle2 className="h-8 w-8" />
                  </div>

                  <h1 className="mt-6 text-2xl font-bold text-slate-900">
                    Password Updated
                  </h1>

                  <p className="mt-3 text-sm leading-6 text-slate-500">
                    Your password has been changed successfully. You can now
                    sign in using the new password.
                  </p>

                  <Link
                    to="/login"
                    className="mt-6 inline-flex w-full items-center justify-center rounded-xl bg-blue-700 px-5 py-3.5 text-sm font-bold text-white hover:bg-blue-800"
                  >
                    Continue to Login
                  </Link>
                </div>
              )}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

function PasswordInput({
  label,
  value,
  onChange,
  showPassword,
  onToggle,
}) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-bold text-slate-700">
        {label}
      </span>

      <div className="relative">
        <LockKeyhole className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />

        <input
          type={showPassword ? "text" : "password"}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="form-control px-11"
          placeholder="Enter password"
        />

        <button
          type="button"
          onClick={onToggle}
          className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:text-blue-700"
          aria-label={showPassword ? "Hide password" : "Show password"}
        >
          {showPassword ? (
            <EyeOff className="h-5 w-5" />
          ) : (
            <Eye className="h-5 w-5" />
          )}
        </button>
      </div>
    </label>
  );
}

function PasswordCheck({ passed, label }) {
  return (
    <div
      className={`flex items-center gap-2 text-xs font-semibold ${
        passed ? "text-emerald-700" : "text-slate-400"
      }`}
    >
      <CheckCircle2 className="h-4 w-4 shrink-0" />
      {label}
    </div>
  );
}

export default ResetPasswordPage;