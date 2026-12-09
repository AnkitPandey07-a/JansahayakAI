import {
  ArrowLeft,
  CheckCircle2,
  LoaderCircle,
  Mail,
  RefreshCcw,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Link,
  useNavigate,
} from "react-router";

import AuthLayout from "../../layouts/AuthLayout";
import { useAuth } from "../../context/AuthContext";

const INITIAL_OTP = ["", "", "", "", "", ""];
const DEMO_OTP = "123456";
const RESEND_SECONDS = 30;

function OtpLoginPage() {
  const navigate = useNavigate();
  const { login } = useAuth();

  const otpInputRefs = useRef([]);
  const redirectTimerRef = useRef(null);
  const sendTimerRef = useRef(null);
  const verifyTimerRef = useRef(null);

  const [step, setStep] = useState("identifier");
  const [identifier, setIdentifier] = useState("");
  const [otp, setOtp] = useState(INITIAL_OTP);
  const [error, setError] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [resendTime, setResendTime] = useState(RESEND_SECONDS);
  const [isVerified, setIsVerified] = useState(false);

  const normalizedIdentifier = identifier.trim();

  const completedOtp = useMemo(
    () => otp.join(""),
    [otp],
  );

  const identifierIsEmail =
    normalizedIdentifier.includes("@");

  useEffect(() => {
    if (step !== "otp" || resendTime <= 0) {
      return undefined;
    }

    const intervalId = window.setInterval(() => {
      setResendTime((current) =>
        current > 0 ? current - 1 : 0,
      );
    }, 1000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [step, resendTime]);

  useEffect(() => {
    return () => {
      if (sendTimerRef.current) {
        window.clearTimeout(sendTimerRef.current);
      }

      if (verifyTimerRef.current) {
        window.clearTimeout(verifyTimerRef.current);
      }

      if (redirectTimerRef.current) {
        window.clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  const validateIdentifier = () => {
    if (!normalizedIdentifier) {
      return "Mobile number or email is required.";
    }

    const emailPattern =
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    const mobilePattern =
      /^[6-9]\d{9}$/;

    const isValidEmail =
      emailPattern.test(normalizedIdentifier);

    const isValidMobile =
      mobilePattern.test(normalizedIdentifier);

    if (!isValidEmail && !isValidMobile) {
      return "Enter a valid email address or 10-digit Indian mobile number.";
    }

    return "";
  };

  const focusOtpInput = (index) => {
    otpInputRefs.current[index]?.focus();
  };

  const handleSendOtp = (event) => {
    event.preventDefault();

    const validationError =
      validateIdentifier();

    if (validationError) {
      setError(validationError);
      return;
    }

    setError("");
    setIsSending(true);

    sendTimerRef.current = window.setTimeout(() => {
      setIsSending(false);
      setStep("otp");
      setOtp(INITIAL_OTP);
      setResendTime(RESEND_SECONDS);

      window.setTimeout(() => {
        focusOtpInput(0);
      }, 100);
    }, 900);
  };

  const handleOtpChange = (index, value) => {
    const numericValue = value
      .replace(/\D/g, "")
      .slice(-1);

    setOtp((current) => {
      const updatedOtp = [...current];
      updatedOtp[index] = numericValue;

      return updatedOtp;
    });

    setError("");

    if (
      numericValue &&
      index < INITIAL_OTP.length - 1
    ) {
      focusOtpInput(index + 1);
    }
  };

  const handleOtpKeyDown = (
    index,
    event,
  ) => {
    if (
      event.key === "Backspace" &&
      !otp[index] &&
      index > 0
    ) {
      focusOtpInput(index - 1);
      return;
    }

    if (
      event.key === "ArrowLeft" &&
      index > 0
    ) {
      focusOtpInput(index - 1);
      return;
    }

    if (
      event.key === "ArrowRight" &&
      index < INITIAL_OTP.length - 1
    ) {
      focusOtpInput(index + 1);
    }
  };

  const handleOtpPaste = (event) => {
    event.preventDefault();

    const pastedValue =
      event.clipboardData
        .getData("text")
        .replace(/\D/g, "")
        .slice(0, INITIAL_OTP.length);

    if (!pastedValue) {
      return;
    }

    const pastedOtp = Array.from(
      {
        length: INITIAL_OTP.length,
      },
      (_, index) =>
        pastedValue[index] || "",
    );

    setOtp(pastedOtp);
    setError("");

    const focusIndex = Math.min(
      pastedValue.length,
      INITIAL_OTP.length - 1,
    );

    focusOtpInput(focusIndex);
  };

  const handleVerifyOtp = (event) => {
    event.preventDefault();

    if (
      completedOtp.length !==
      INITIAL_OTP.length
    ) {
      setError(
        "Enter the complete 6-digit OTP.",
      );
      return;
    }

    setError("");
    setIsVerifying(true);

    verifyTimerRef.current =
      window.setTimeout(() => {
        setIsVerifying(false);

        if (completedOtp !== DEMO_OTP) {
          setError(
            "Invalid OTP. Use 123456 for frontend testing.",
          );
          return;
        }

        login({
          name: "Arjun Kumar",
          email: identifierIsEmail
            ? normalizedIdentifier
            : "",
          phone: identifierIsEmail
            ? ""
            : normalizedIdentifier,
          loginMethod: "otp",
        });

        setIsVerified(true);

        redirectTimerRef.current =
          window.setTimeout(() => {
            navigate("/dashboard", {
              replace: true,
            });
          }, 1200);
      }, 900);
  };

  const handleResendOtp = () => {
    if (resendTime > 0 || isSending) {
      return;
    }

    setOtp(INITIAL_OTP);
    setError("");
    setIsSending(true);

    sendTimerRef.current = window.setTimeout(() => {
      setIsSending(false);
      setResendTime(RESEND_SECONDS);
      focusOtpInput(0);
    }, 700);
  };

  const handleChangeIdentifier = () => {
    setStep("identifier");
    setOtp(INITIAL_OTP);
    setError("");
    setResendTime(RESEND_SECONDS);
    setIsSending(false);
    setIsVerifying(false);
  };

  return (
    <AuthLayout>
      <Link
        to="/login"
        className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 transition hover:text-blue-700"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Password Login
      </Link>

      {!isVerified ? (
        <>
          <div className="mt-7 space-y-2">
            <p className="text-xs font-extrabold uppercase tracking-wider text-blue-700">
              Secure OTP Access
            </p>

            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              Login with OTP
            </h1>

            <p className="text-sm leading-relaxed text-slate-500">
              {step === "identifier"
                ? "Enter your registered mobile number or email address."
                : `Enter the 6-digit OTP sent to ${normalizedIdentifier}.`}
            </p>
          </div>

          {step === "identifier" ? (
            <form
              onSubmit={handleSendOtp}
              className="mt-8 space-y-5"
              noValidate
            >
              <label className="block">
                <span className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-600">
                  Mobile Number or Email
                </span>

                <div
                  className={`flex items-center rounded-xl border bg-white px-4 transition-all focus-within:ring-4 ${
                    error
                      ? "border-red-300 focus-within:border-red-500 focus-within:ring-red-100/50"
                      : "border-slate-200 focus-within:border-blue-500 focus-within:ring-blue-100/50"
                  }`}
                >
                  {identifierIsEmail ? (
                    <Mail className="h-5 w-5 shrink-0 text-slate-400" />
                  ) : (
                    <Smartphone className="h-5 w-5 shrink-0 text-slate-400" />
                  )}

                  <input
                    type="text"
                    value={identifier}
                    onChange={(event) => {
                      setIdentifier(
                        event.target.value,
                      );
                      setError("");
                    }}
                    placeholder="Enter mobile number or email"
                    autoComplete="username"
                    className="w-full border-none bg-transparent px-3 py-3 text-sm text-slate-900 outline-none placeholder:text-slate-400"
                  />
                </div>
              </label>

              {error && (
                <p className="text-xs font-semibold text-red-600">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={isSending}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-700 to-indigo-600 px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-blue-700/20 transition hover:from-blue-800 hover:to-indigo-700 disabled:cursor-wait disabled:from-slate-300 disabled:to-slate-300"
              >
                {isSending ? (
                  <>
                    <LoaderCircle className="h-5 w-5 animate-spin" />
                    Sending OTP
                  </>
                ) : (
                  <>
                    <Smartphone className="h-5 w-5" />
                    Send OTP
                  </>
                )}
              </button>
            </form>
          ) : (
            <form
              onSubmit={handleVerifyOtp}
              className="mt-8"
              noValidate
            >
              <div className="rounded-2xl border border-blue-100 bg-blue-50 p-4">
                <div className="flex items-start gap-3">
                  <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" />

                  <div>
                    <p className="text-sm font-bold text-blue-900">
                      OTP sent successfully
                    </p>

                    <p className="mt-1 text-xs leading-5 text-blue-700">
                      Frontend testing ke liye
                      OTP{" "}
                      <strong>{DEMO_OTP}</strong>{" "}
                      use karo.
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-6">
                <label className="block text-center text-xs font-bold uppercase tracking-wider text-slate-600">
                  Enter 6-digit OTP
                </label>

                <div
                  className="mt-4 grid grid-cols-6 gap-2 sm:gap-3"
                  onPaste={handleOtpPaste}
                >
                  {otp.map((digit, index) => (
                    <input
                      key={index}
                      ref={(element) => {
                        otpInputRefs.current[index] =
                          element;
                      }}
                      type="text"
                      inputMode="numeric"
                      autoComplete={
                        index === 0
                          ? "one-time-code"
                          : "off"
                      }
                      maxLength="1"
                      value={digit}
                      onChange={(event) =>
                        handleOtpChange(
                          index,
                          event.target.value,
                        )
                      }
                      onKeyDown={(event) =>
                        handleOtpKeyDown(
                          index,
                          event,
                        )
                      }
                      aria-label={`OTP digit ${
                        index + 1
                      }`}
                      className={`h-12 min-w-0 rounded-xl border text-center text-lg font-extrabold outline-none transition focus:ring-4 sm:h-14 ${
                        error
                          ? "border-red-300 focus:border-red-500 focus:ring-red-100"
                          : "border-slate-200 focus:border-blue-500 focus:ring-blue-100"
                      }`}
                    />
                  ))}
                </div>
              </div>

              {error && (
                <p className="mt-3 text-center text-xs font-semibold text-red-600">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={
                  completedOtp.length !==
                    INITIAL_OTP.length ||
                  isVerifying
                }
                className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-700 to-indigo-600 px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-blue-700/20 transition hover:from-blue-800 hover:to-indigo-700 disabled:cursor-not-allowed disabled:from-slate-300 disabled:to-slate-300"
              >
                {isVerifying ? (
                  <>
                    <LoaderCircle className="h-5 w-5 animate-spin" />
                    Verifying OTP
                  </>
                ) : (
                  "Verify & Login"
                )}
              </button>

              <div className="mt-5 flex flex-col items-center justify-between gap-3 text-sm sm:flex-row">
                <button
                  type="button"
                  onClick={
                    handleChangeIdentifier
                  }
                  disabled={
                    isVerifying || isSending
                  }
                  className="font-bold text-slate-600 hover:text-blue-700 disabled:cursor-not-allowed disabled:text-slate-400"
                >
                  Change mobile/email
                </button>

                <button
                  type="button"
                  onClick={handleResendOtp}
                  disabled={
                    resendTime > 0 ||
                    isSending ||
                    isVerifying
                  }
                  className="inline-flex items-center gap-2 font-bold text-blue-700 disabled:cursor-not-allowed disabled:text-slate-400"
                >
                  {isSending ? (
                    <>
                      <LoaderCircle className="h-4 w-4 animate-spin" />
                      Sending OTP
                    </>
                  ) : (
                    <>
                      <RefreshCcw className="h-4 w-4" />

                      {resendTime > 0
                        ? `Resend in ${resendTime}s`
                        : "Resend OTP"}
                    </>
                  )}
                </button>
              </div>
            </form>
          )}

          <p className="mt-8 text-center text-sm text-slate-600">
            Prefer password login?{" "}
            <Link
              to="/login"
              className="font-bold text-blue-700 hover:underline"
            >
              Sign in with password
            </Link>
          </p>
        </>
      ) : (
        <div className="mt-10 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
            <CheckCircle2 className="h-8 w-8" />
          </div>

          <h1 className="mt-6 text-2xl font-extrabold text-slate-900">
            Login Successful
          </h1>

          <p className="mt-3 text-sm leading-6 text-slate-500">
            OTP verified successfully.
            Redirecting to your dashboard.
          </p>

          <LoaderCircle className="mx-auto mt-5 h-6 w-6 animate-spin text-blue-700" />
        </div>
      )}
    </AuthLayout>
  );
}

export default OtpLoginPage;