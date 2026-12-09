import {
  BadgeCheck,
  CheckCircle2,
  KeyRound,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  UserRound,
} from "lucide-react";

function DetailRow({ label, value }) {
  return (
    <div className="flex flex-col gap-1 border-b border-slate-100/60 py-3 sm:flex-row sm:justify-between sm:items-center sm:gap-5 transition-colors duration-200 hover:bg-slate-50/40 px-2 rounded-lg">
      <span className="text-xs font-bold uppercase tracking-wider text-slate-400">{label}</span>

      <span className="break-words text-sm font-semibold text-slate-800 sm:text-right">
        {value || <span className="text-slate-400 font-normal italic">Not provided</span>}
      </span>
    </div>
  );
}

function VerifyFinishStep({
  formData,
  errors,
  otp,
  onOtpChange,
  onBack,
  onSendOtp,
  onSubmit,
  isOtpSent,
  isSendingOtp,
  isSubmitting,
}) {
  return (
    <div className="mt-7 space-y-6">
      <section className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_8px_30px_rgba(0,0,0,0.02)]">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700 border border-blue-100/50 shadow-sm">
            <UserRound className="h-5 w-5" />
          </div>

          <div>
            <h2 className="text-lg font-extrabold text-slate-900 tracking-tight">
              Review your information
            </h2>

            <p className="mt-0.5 text-xs text-slate-500 leading-relaxed">
              Please verify your details before creating the account.
            </p>
          </div>
        </div>

        <div className="mt-6 grid gap-x-8 gap-y-1 lg:grid-cols-2">
          <div className="space-y-1">
            <DetailRow label="Full Name" value={formData.fullName} />
            <DetailRow label="Mobile Number" value={formData.mobileNumber} />
            <DetailRow label="Email" value={formData.email} />
            <DetailRow label="Date of Birth" value={formData.dateOfBirth} />
            <DetailRow label="Occupation" value={formData.occupation} />
            <DetailRow label="Annual Income" value={formData.annualIncome} />
          </div>

          <div className="space-y-1">
            <DetailRow label="State" value={formData.state} />
            <DetailRow label="District" value={formData.district} />
            <DetailRow label="PIN Code" value={formData.pinCode} />
            <DetailRow label="Gender" value={formData.gender} />
            <DetailRow
              label="Social Category"
              value={formData.socialCategory}
            />
            <DetailRow
              label="Employment Status"
              value={formData.employmentStatus}
            />
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-blue-100 bg-gradient-to-br from-blue-50/70 to-indigo-50/30 p-5 sm:p-6 shadow-[0_4px_20px_rgba(59,130,246,0.02)]">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-blue-700 shadow-sm border border-slate-100">
            <ShieldCheck className="h-5 w-5 text-blue-600" />
          </div>

          <div>
            <h2 className="text-lg font-extrabold text-slate-900 tracking-tight">
              Verify your mobile number
            </h2>

            <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
              We will send a 6-digit OTP to{" "}
              <span className="font-bold text-slate-800">
                +91 {formData.mobileNumber}
              </span>
              .
            </p>
          </div>
        </div>

        {!isOtpSent && (
          <button
            type="button"
            onClick={onSendOtp}
            disabled={isSendingOtp}
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-white hover:bg-blue-50 text-blue-700 border border-blue-100 px-6 py-3.5 text-sm font-bold shadow-sm transition-all duration-200 hover:shadow-md active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto cursor-pointer"
          >
            <Phone className="h-4.5 w-4.5" />
            {isSendingOtp ? "Sending OTP..." : "Send OTP"}
          </button>
        )}

        {isOtpSent && (
          <div className="mt-5 space-y-4">
            <div className="group">
              <label
                htmlFor="otp"
                className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600 group-focus-within:text-blue-700 transition-colors duration-200"
              >
                Enter OTP
              </label>

              <div
                className={`flex items-center rounded-xl border bg-white px-4 transition-all duration-200 focus-within:shadow-[0_4px_16px_rgba(59,130,246,0.04)] focus-within:ring-4 ${
                  errors.otp
                    ? "border-red-300 focus-within:border-red-500 focus-within:ring-red-100/50"
                    : "border-slate-200 focus-within:border-blue-500 focus-within:ring-blue-100/50"
                }`}
              >
                <KeyRound className="h-5 w-5 shrink-0 text-slate-400 group-focus-within:text-blue-600 transition-colors" />

                <input
                  id="otp"
                  name="otp"
                  type="text"
                  inputMode="numeric"
                  value={otp}
                  onChange={onOtpChange}
                  maxLength={6}
                  placeholder="Enter 6-digit OTP"
                  className="w-full border-none bg-transparent px-3 py-3 text-sm tracking-[0.35em] text-slate-900 outline-none placeholder:tracking-normal placeholder:text-slate-400/80"
                />
              </div>
            </div>

            {errors.otp && (
              <p className="text-xs font-semibold text-red-600 tracking-wide">{errors.otp}</p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 bg-white/40 p-3 rounded-xl border border-blue-100/40">
              <p className="text-xs font-bold text-emerald-700 flex items-center gap-1.5">
                <span className="inline-block h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                OTP sent successfully. (Demo use: 123456)
              </p>

              <button
                type="button"
                onClick={onSendOtp}
                disabled={isSendingOtp}
                className="text-xs font-bold text-blue-700 hover:text-blue-800 hover:underline disabled:opacity-60 cursor-pointer"
              >
                Resend OTP
              </button>
            </div>
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4 transition-all duration-200">
        <div className="flex items-start gap-3">
          <BadgeCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />

          <p className="text-xs leading-relaxed text-slate-600">
            By creating your account, you confirm that the provided details are
            correct and agree to receive relevant scheme and service updates.
          </p>
        </div>
      </section>

      <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
        <button
          type="button"
          onClick={onBack}
          disabled={isSubmitting}
          className="rounded-xl border border-slate-300 bg-white px-7 py-3.5 text-sm font-bold text-slate-700 transition hover:bg-slate-50 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
        >
          Back
        </button>

        <button
          type="button"
          onClick={onSubmit}
          disabled={!isOtpSent || isSubmitting}
          className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-700 to-indigo-600 px-8 py-3.5 text-sm font-bold text-white shadow-lg shadow-blue-700/20 transition-all duration-200 hover:from-blue-800 hover:to-indigo-700 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
        >
          {isSubmitting ? (
            <span className="flex items-center gap-2">
              <span className="h-4.5 w-4.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
              Creating Account...
            </span>
          ) : (
            <>
              <CheckCircle2 className="h-5 w-5" />
              Create Account
            </>
          )}
        </button>
      </div>

      <div className="mt-6 grid gap-3 text-xs text-slate-500 sm:grid-cols-3">
        <div className="flex items-center gap-2 rounded-xl bg-slate-50 border border-slate-100 p-3 shadow-[0_2px_8px_rgba(0,0,0,0.01)] hover:bg-white transition-colors duration-200">
          <Phone className="h-4 w-4 text-blue-700" />
          Mobile verification
        </div>

        <div className="flex items-center gap-2 rounded-xl bg-slate-50 border border-slate-100 p-3 shadow-[0_2px_8px_rgba(0,0,0,0.01)] hover:bg-white transition-colors duration-200">
          <Mail className="h-4 w-4 text-blue-700" />
          Secure registration
        </div>

        <div className="flex items-center gap-2 rounded-xl bg-slate-50 border border-slate-100 p-3 shadow-[0_2px_8px_rgba(0,0,0,0.01)] hover:bg-white transition-colors duration-200">
          <MapPin className="h-4 w-4 text-blue-700" />
          Personalized services
        </div>
      </div>
    </div>
  );
}

export default VerifyFinishStep;