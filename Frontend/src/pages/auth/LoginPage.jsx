import { Mail, Smartphone } from "lucide-react";
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";

import PasswordInput from "../../components/auth/PasswordInput";
import { useAuth } from "../../context/AuthContext";
import AuthLayout from "../../layouts/AuthLayout";

const initialForm = {
  identifier: "",
  password: "",
  rememberMe: false,
};

function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();

  const [formData, setFormData] = useState(initialForm);
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleChange = (event) => {
    const { name, value, type, checked } = event.target;

    setFormData((current) => ({
      ...current,
      [name]: type === "checkbox" ? checked : value,
    }));

    setErrors((current) => ({
      ...current,
      [name]: "",
    }));
    setApiError("");
  };

  const validateForm = () => {
    const nextErrors = {};

    if (!formData.identifier.trim()) {
      nextErrors.identifier = "Mobile number or email is required.";
    }

    if (!formData.password) {
      nextErrors.password = "Password is required.";
    } else if (formData.password.length < 6) {
      nextErrors.password = "Password must contain at least 6 characters.";
    }

    return nextErrors;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    const validationErrors = validateForm();

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setIsSubmitting(true);
    setApiError("");

    try {
      const identifier = formData.identifier.trim();

      await login({
        email: identifier,
        password: formData.password,
      });

      const redirectPath = location.state?.from || "/dashboard";
      navigate(redirectPath, { replace: true });
    } catch (err) {
      setApiError(err?.message || "Invalid credentials or login failed.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout>
      <div className="space-y-1">
        <p className="text-xs font-extrabold uppercase tracking-wider text-blue-700">
          Welcome to JanSahayak AI
        </p>

        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
          Sign in to your account
        </h1>

        <p className="text-sm leading-relaxed text-slate-500">
          Enter your registered mobile number or email to continue.
        </p>
      </div>

      {apiError && (
        <div className="mt-4 rounded-xl bg-red-50 border border-red-200 p-3 text-xs font-semibold text-red-600">
          {apiError}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-8 space-y-5" noValidate>
        <div className="group w-full">
          <label
            htmlFor="identifier"
            className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600 group-focus-within:text-blue-700 transition-colors duration-200"
          >
            Mobile Number or Email ID
          </label>

          <div
            className={`flex items-center rounded-xl border bg-white px-4 transition-all duration-200 focus-within:shadow-[0_4px_16px_rgba(59,130,246,0.04)] focus-within:ring-4 ${
              errors.identifier
                ? "border-red-300 focus-within:border-red-500 focus-within:ring-red-100/50"
                : "border-slate-200 focus-within:border-blue-500 focus-within:ring-blue-100/50"
            }`}
          >
            <Mail className="h-5 w-5 shrink-0 text-slate-400 group-focus-within:text-blue-600 transition-colors duration-200" />

            <input
              id="identifier"
              name="identifier"
              type="text"
              value={formData.identifier}
              onChange={handleChange}
              placeholder="Enter mobile number or email"
              autoComplete="username"
              className="w-full border-none bg-transparent px-3 py-3 text-sm text-slate-900 outline-none placeholder:text-slate-400/80"
            />
          </div>

          {errors.identifier && (
            <p className="mt-1.5 text-xs font-semibold text-red-600 tracking-wide">
              {errors.identifier}
            </p>
          )}
        </div>

        <PasswordInput
          id="password"
          label="Password"
          value={formData.password}
          onChange={handleChange}
          error={errors.password}
        />

        <div className="flex items-center justify-between gap-4 select-none">
          <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-slate-600">
            <input
              name="rememberMe"
              type="checkbox"
              checked={formData.rememberMe}
              onChange={handleChange}
              className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500/25 accent-blue-600 cursor-pointer"
            />
            Remember me
          </label>

          <Link
            to="/forgot-password"
            className="text-sm font-bold text-blue-700 hover:underline"
          >
            Forgot Password?
          </Link>
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full rounded-xl bg-gradient-to-r from-blue-700 to-indigo-600 px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-blue-700/20 transition-all duration-200 hover:from-blue-800 hover:to-indigo-700 focus:outline-none focus:ring-4 focus:ring-blue-200 active:scale-[0.99] disabled:cursor-wait disabled:from-slate-300 disabled:to-slate-300"
        >
          {isSubmitting ? "Signing In..." : "Sign In"}
        </button>
      </form>

      <div className="my-7 flex items-center gap-4">
        <div className="h-px flex-1 bg-slate-200" />
        <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
          Or continue with
        </span>
        <div className="h-px flex-1 bg-slate-200" />
      </div>

      <div className="space-y-3">
        <Link
          to="/otp-login"
          className="flex w-full items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3.5 text-sm font-bold text-slate-700 shadow-sm transition-all duration-200 hover:border-blue-300 hover:bg-blue-50/30 hover:shadow-md active:scale-[0.99]"
        >
          <Smartphone className="h-5 w-5 text-blue-700" />
          Login with OTP
        </Link>

        <button
          type="button"
          className="flex w-full items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3.5 text-sm font-bold text-slate-700 shadow-sm transition-all duration-200 hover:border-slate-350 hover:bg-slate-50/50 hover:shadow-md active:scale-[0.99] cursor-pointer"
        >
          <span className="text-lg font-extrabold leading-none select-none">
            <span className="text-blue-600">G</span>
          </span>
          Continue with Google
        </button>
      </div>

      <p className="mt-8 text-center text-sm text-slate-600">
        Don&apos;t have an account?{" "}
        <Link
          to="/register"
          className="font-bold text-blue-700 hover:text-blue-800 hover:underline"
        >
          Create Account
        </Link>
      </p>

      <div className="mt-8 flex justify-center">
        <select
          aria-label="Select language"
          className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-600 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10 transition-all cursor-pointer"
          defaultValue="english"
        >
          <option value="english">🌐 English</option>
          <option value="hindi">🌐 हिन्दी</option>
          <option value="punjabi">🌐 ਪੰਜਾਬੀ</option>
        </select>
      </div>
    </AuthLayout>
  );
}

export default LoginPage;
