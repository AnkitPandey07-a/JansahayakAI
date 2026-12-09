import {
  BriefcaseBusiness,
  CalendarDays,
  Globe2,
  IndianRupee,
  Mail,
  MapPin,
  Phone,
  User,
  Users,
} from "lucide-react";

import FormInput from "../../ui/FormInput";
import FormSelect from "../../ui/FormSelect";
import PasswordInput from "../PasswordInput";

import {
  citizenTypes,
  districtsByState,
  incomeRanges,
  languages,
  occupations,
  states,
} from "../../../constants/registerOptions";

function BasicInfoStep({
  formData,
  errors,
  onChange,
  onContinue,
}) {
  const districtOptions = districtsByState[formData.state] || [];

  return (
    <form
      onSubmit={onContinue}
      className="mt-7"
      noValidate
    >
      <div className="grid gap-5 md:grid-cols-2">
        <FormInput
          id="fullName"
          name="fullName"
          label="Full Name"
          value={formData.fullName}
          onChange={onChange}
          placeholder="Enter your full name"
          error={errors.fullName}
          icon={User}
          autoComplete="name"
        />

        <FormInput
          id="mobileNumber"
          name="mobileNumber"
          label="Mobile Number"
          type="tel"
          value={formData.mobileNumber}
          onChange={onChange}
          placeholder="Enter 10-digit mobile number"
          error={errors.mobileNumber}
          icon={Phone}
          autoComplete="tel"
        />

        <FormInput
          id="email"
          name="email"
          label="Email Address"
          type="email"
          value={formData.email}
          onChange={onChange}
          placeholder="Enter your email address"
          error={errors.email}
          icon={Mail}
          autoComplete="email"
        />

        <FormInput
          id="dateOfBirth"
          name="dateOfBirth"
          label="Date of Birth"
          type="date"
          value={formData.dateOfBirth}
          onChange={onChange}
          error={errors.dateOfBirth}
          icon={CalendarDays}
          autoComplete="bday"
        />

        <PasswordInput
          id="password"
          label="Password"
          value={formData.password}
          onChange={onChange}
          error={errors.password}
          autoComplete="new-password"
        />

        <PasswordInput
          id="confirmPassword"
          label="Confirm Password"
          value={formData.confirmPassword}
          onChange={onChange}
          error={errors.confirmPassword}
          autoComplete="new-password"
          placeholder="Confirm your password"
        />

        <FormSelect
          id="state"
          name="state"
          label="State"
          value={formData.state}
          onChange={onChange}
          options={states}
          placeholder="Select state"
          error={errors.state}
          icon={MapPin}
        />

        <FormSelect
          id="district"
          name="district"
          label="District"
          value={formData.district}
          onChange={onChange}
          options={districtOptions}
          placeholder={
            formData.state
              ? "Select district"
              : "Select state first"
          }
          error={errors.district}
          icon={MapPin}
        />

        <FormSelect
          id="occupation"
          name="occupation"
          label="Occupation"
          value={formData.occupation}
          onChange={onChange}
          options={occupations}
          placeholder="Select occupation"
          error={errors.occupation}
          icon={BriefcaseBusiness}
        />

        <FormSelect
          id="annualIncome"
          name="annualIncome"
          label="Annual Income"
          value={formData.annualIncome}
          onChange={onChange}
          options={incomeRanges}
          placeholder="Select income range"
          error={errors.annualIncome}
          icon={IndianRupee}
        />

        <FormSelect
          id="citizenType"
          name="citizenType"
          label="Citizen Type"
          value={formData.citizenType}
          onChange={onChange}
          options={citizenTypes}
          placeholder="Select citizen type"
          error={errors.citizenType}
          icon={Users}
        />

        <FormSelect
          id="preferredLanguage"
          name="preferredLanguage"
          label="Preferred Language"
          value={formData.preferredLanguage}
          onChange={onChange}
          options={languages}
          placeholder="Select language"
          error={errors.preferredLanguage}
          icon={Globe2}
        />
      </div>

      <div className="mt-6 rounded-2xl border border-slate-100 bg-slate-50/50 p-4 transition-all duration-200 hover:bg-slate-50">
        <label className="flex cursor-pointer items-start gap-3">
          <input
            id="acceptedTerms"
            name="acceptedTerms"
            type="checkbox"
            checked={formData.acceptedTerms}
            onChange={onChange}
            className="mt-1 h-4 w-4 shrink-0 rounded border-slate-300 text-blue-600 focus:ring-blue-500/25 accent-blue-600 cursor-pointer"
          />

          <span className="text-sm leading-relaxed text-slate-600 select-none">
            I agree to the{" "}
            <button
              type="button"
              className="font-bold text-blue-700 hover:text-blue-800 hover:underline cursor-pointer"
            >
              Terms & Conditions
            </button>{" "}
            and{" "}
            <button
              type="button"
              className="font-bold text-blue-700 hover:text-blue-800 hover:underline cursor-pointer"
            >
              Privacy Policy
            </button>
            .
          </span>
        </label>

        {errors.acceptedTerms && (
          <p className="mt-2 text-xs font-semibold text-red-600">
            {errors.acceptedTerms}
          </p>
        )}
      </div>

      <button
        type="submit"
        className="mt-7 flex w-full items-center justify-center rounded-xl bg-gradient-to-r from-blue-700 to-indigo-600 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-blue-700/20 transition-all duration-200 hover:from-blue-800 hover:to-indigo-700 focus:outline-none focus:ring-4 focus:ring-blue-200 active:scale-[0.99] cursor-pointer"
      >
        Continue
      </button>
    </form>
  );
}

export default BasicInfoStep;