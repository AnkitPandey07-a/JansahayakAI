import {
  Accessibility,
  BookOpen,
  BriefcaseBusiness,
  Heart,
  UserRound,
  Users,
} from "lucide-react";

import FormInput from "../../ui/FormInput";
import FormSelect from "../../ui/FormSelect";

import {
  disabilityOptions,
  educationLevels,
  employmentStatuses,
  genders,
  maritalStatuses,
  socialCategories,
} from "../../../constants/registerOptions";

function AdditionalDetailsStep({
  formData,
  errors,
  onChange,
  onBack,
  onContinue,
}) {
  return (
    <form onSubmit={onContinue} className="mt-7" noValidate>
      <div className="grid gap-5 md:grid-cols-2">
        <FormSelect
          id="gender"
          name="gender"
          label="Gender"
          value={formData.gender}
          onChange={onChange}
          options={genders}
          placeholder="Select gender"
          error={errors.gender}
          icon={UserRound}
        />

        <FormSelect
          id="socialCategory"
          name="socialCategory"
          label="Social Category"
          value={formData.socialCategory}
          onChange={onChange}
          options={socialCategories}
          placeholder="Select social category"
          error={errors.socialCategory}
          icon={Users}
        />

        <FormSelect
          id="educationLevel"
          name="educationLevel"
          label="Highest Education"
          value={formData.educationLevel}
          onChange={onChange}
          options={educationLevels}
          placeholder="Select education level"
          error={errors.educationLevel}
          icon={BookOpen}
        />

        <FormSelect
          id="employmentStatus"
          name="employmentStatus"
          label="Employment Status"
          value={formData.employmentStatus}
          onChange={onChange}
          options={employmentStatuses}
          placeholder="Select employment status"
          error={errors.employmentStatus}
          icon={BriefcaseBusiness}
        />

        <FormSelect
          id="maritalStatus"
          name="maritalStatus"
          label="Marital Status"
          value={formData.maritalStatus}
          onChange={onChange}
          options={maritalStatuses}
          placeholder="Select marital status"
          error={errors.maritalStatus}
          icon={Heart}
        />

        <FormSelect
          id="hasDisability"
          name="hasDisability"
          label="Person with Disability"
          value={formData.hasDisability}
          onChange={onChange}
          options={disabilityOptions}
          placeholder="Select an option"
          error={errors.hasDisability}
          icon={Accessibility}
        />

        <FormInput
          id="familyMembers"
          name="familyMembers"
          label="Number of Family Members"
          type="number"
          value={formData.familyMembers}
          onChange={onChange}
          placeholder="Enter family member count"
          error={errors.familyMembers}
          icon={Users}
          min={1}
          max={30}
        />

        <FormInput
          id="dependents"
          name="dependents"
          label="Number of Dependents"
          type="number"
          value={formData.dependents}
          onChange={onChange}
          placeholder="Enter dependent count"
          error={errors.dependents}
          icon={Users}
          min={0}
          max={30}
        />
      </div>

      {formData.hasDisability === "yes" && (
        <div className="mt-5 rounded-2xl border border-blue-100 bg-gradient-to-br from-blue-50/70 to-indigo-50/20 p-5 shadow-[0_4px_16px_rgba(59,130,246,0.01)] transition-all duration-300">
          <FormInput
            id="disabilityPercentage"
            name="disabilityPercentage"
            label="Disability Percentage"
            type="number"
            value={formData.disabilityPercentage}
            onChange={onChange}
            placeholder="Enter percentage"
            error={errors.disabilityPercentage}
            icon={Accessibility}
            min={1}
            max={100}
          />

          <p className="mt-2 text-xs leading-relaxed text-slate-500">
            This information helps us identify relevant disability assistance
            schemes.
          </p>
        </div>
      )}

      <div className="mt-6 rounded-2xl border border-slate-200/80 bg-slate-50/30 p-5 transition-all duration-200">
        <label className="flex cursor-pointer items-start gap-3 select-none">
          <input
            id="hasRationCard"
            name="hasRationCard"
            type="checkbox"
            checked={formData.hasRationCard}
            onChange={onChange}
            className="mt-1 h-4 w-4 shrink-0 rounded border-slate-300 text-blue-600 focus:ring-blue-500/25 accent-blue-600 cursor-pointer"
          />

          <span>
            <span className="block text-sm font-bold text-slate-800">
              I have a ration card
            </span>

            <span className="mt-1 block text-xs leading-normal text-slate-500">
              This may help identify food security and welfare schemes.
            </span>
          </span>
        </label>

        <hr className="my-4 border-slate-200/60" />

        <label className="flex cursor-pointer items-start gap-3 select-none">
          <input
            id="isMinorityCommunity"
            name="isMinorityCommunity"
            type="checkbox"
            checked={formData.isMinorityCommunity}
            onChange={onChange}
            className="mt-1 h-4 w-4 shrink-0 rounded border-slate-300 text-blue-600 focus:ring-blue-500/25 accent-blue-600 cursor-pointer"
          />

          <span>
            <span className="block text-sm font-bold text-slate-800">
              I belong to a minority community
            </span>

            <span className="mt-1 block text-xs leading-normal text-slate-500">
              This information is optional and used only for relevant scheme
              recommendations.
            </span>
          </span>
        </label>
      </div>

      <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
        <button
          type="button"
          onClick={onBack}
          className="rounded-xl border border-slate-300 bg-white px-7 py-3.5 text-sm font-bold text-slate-700 transition hover:bg-slate-50 active:scale-[0.99] cursor-pointer"
        >
          Back
        </button>

        <button
          type="submit"
          className="rounded-xl bg-gradient-to-r from-blue-700 to-indigo-600 px-8 py-3.5 text-sm font-bold text-white shadow-lg shadow-blue-700/20 transition-all duration-200 hover:from-blue-800 hover:to-indigo-700 focus:outline-none focus:ring-4 focus:ring-blue-200 active:scale-[0.99] cursor-pointer"
        >
          Continue
        </button>
      </div>
    </form>
  );
}

export default AdditionalDetailsStep;