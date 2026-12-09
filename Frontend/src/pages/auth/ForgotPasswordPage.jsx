import {
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  LoaderCircle,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";

function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [isSent, setIsSent] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = (event) => {
    event.preventDefault();

    const normalizedEmail = email.trim();

    if (!normalizedEmail) {
      setError("Email address is required.");
      return;
    }

    if (!/\S+@\S+\.\S+/.test(normalizedEmail)) {
      setError("Enter a valid email address.");
      return;
    }

    setError("");
    setIsSending(true);

    window.setTimeout(() => {
      setIsSending(false);
      setIsSent(true);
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
                <KeyRound className="h-4 w-4" />
                Secure account recovery
              </span>

              <h2 className="mt-6 text-4xl font-bold leading-tight">
                Recover access to your citizen account
              </h2>

              <p className="mt-5 text-base leading-8 text-blue-100">
                Enter your registered email address and we will send password
                reset instructions.
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/10 p-5">
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300" />

              <p className="text-sm leading-6 text-blue-50">
                For security, password reset links will expire after a limited
                time and can be used only once.
              </p>
            </div>
          </div>
        </section>

        <section className="flex items-center justify-center px-5 py-10 sm:px-8">
          <div className="w-full max-w-md">
            <Link
              to="/login"
              className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 transition hover:text-blue-700"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Login
            </Link>

            <div className="mt-8 rounded-3xl border border-slate-200 bg-white p-6 shadow-xl shadow-slate-200/60 sm:p-8">
              {!isSent ? (
                <>
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-700">
                    <KeyRound className="h-7 w-7" />
                  </div>

                  <h1 className="mt-6 text-3xl font-bold text-slate-900">
                    Forgot Password?
                  </h1>

                  <p className="mt-3 text-sm leading-6 text-slate-500">
                    Enter the email address linked with your JanSahayak account.
                  </p>

                  <form onSubmit={handleSubmit} className="mt-7">
                    <label className="block">
                      <span className="mb-2 block text-sm font-bold text-slate-700">
                        Registered Email Address
                      </span>

                      <div className="relative">
                        <Mail className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />

                        <input
                          type="email"
                          value={email}
                          onChange={(event) => {
                            setEmail(event.target.value);
                            setError("");
                          }}
                          placeholder="Enter your email"
                          className="form-control pl-11"
                        />
                      </div>
                    </label>

                    {error && (
                      <p className="mt-2 text-sm font-semibold text-red-600">
                        {error}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={isSending}
                      className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-3.5 text-sm font-bold text-white transition hover:bg-blue-800 disabled:cursor-wait disabled:bg-slate-300"
                    >
                      {isSending ? (
                        <>
                          <LoaderCircle className="h-5 w-5 animate-spin" />
                          Sending Reset Link
                        </>
                      ) : (
                        "Send Reset Link"
                      )}
                    </button>
                  </form>

                  <p className="mt-6 text-center text-sm text-slate-500">
                    Remember your password?{" "}
                    <Link
                      to="/login"
                      className="font-bold text-blue-700 hover:underline"
                    >
                      Sign In
                    </Link>
                  </p>
                </>
              ) : (
                <div className="text-center">
                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
                    <CheckCircle2 className="h-8 w-8" />
                  </div>

                  <h1 className="mt-6 text-2xl font-bold text-slate-900">
                    Check Your Email
                  </h1>

                  <p className="mt-3 text-sm leading-6 text-slate-500">
                    Password reset instructions have been sent to:
                  </p>

                  <p className="mt-2 break-all text-sm font-bold text-slate-800">
                    {email}
                  </p>

                  <div className="mt-6 rounded-2xl bg-blue-50 p-4 text-left">
                    <p className="text-sm leading-6 text-blue-800">
                      This is currently a frontend demonstration. Backend
                      integration will send the actual reset email.
                    </p>
                  </div>

                  <Link
                    to="/reset-password"
                    className="mt-6 inline-flex w-full items-center justify-center rounded-xl bg-blue-700 px-5 py-3.5 text-sm font-bold text-white hover:bg-blue-800"
                  >
                    Open Reset Password Demo
                  </Link>

                  <button
                    type="button"
                    onClick={() => setIsSent(false)}
                    className="mt-3 w-full rounded-xl border border-slate-200 px-5 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50"
                  >
                    Resend Email
                  </button>
                </div>
              )}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

export default ForgotPasswordPage;