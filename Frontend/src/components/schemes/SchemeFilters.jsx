import { RotateCcw, SlidersHorizontal, X } from "lucide-react";

import {
  departments,
  schemeCategories,
  states,
} from "../../constants/schemesData";

function SchemeFilters({
  filters,
  onChange,
  onReset,
  isMobileOpen,
  onMobileClose,
}) {
  const content = (
    <div>
      <div className="flex items-center justify-between border-b border-slate-200 pb-4">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-5 w-5 text-blue-700" />

          <h2 className="font-bold text-slate-900">Filters</h2>
        </div>

        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-1 text-xs font-bold text-blue-700 hover:underline"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset
        </button>
      </div>

      <div className="mt-5">
        <label
          htmlFor="category"
          className="mb-2 block text-xs font-bold uppercase tracking-wide text-slate-500"
        >
          Category
        </label>

        <select
          id="category"
          name="category"
          value={filters.category}
          onChange={onChange}
          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
        >
          {schemeCategories.map((category) => (
            <option key={category} value={category}>
              {category}
            </option>
          ))}
        </select>
      </div>

      <div className="mt-5">
        <label
          htmlFor="state"
          className="mb-2 block text-xs font-bold uppercase tracking-wide text-slate-500"
        >
          State
        </label>

        <select
          id="state"
          name="state"
          value={filters.state}
          onChange={onChange}
          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
        >
          {states.map((state) => (
            <option key={state} value={state}>
              {state}
            </option>
          ))}
        </select>
      </div>

      <div className="mt-5">
        <label
          htmlFor="department"
          className="mb-2 block text-xs font-bold uppercase tracking-wide text-slate-500"
        >
          Department
        </label>

        <select
          id="department"
          name="department"
          value={filters.department}
          onChange={onChange}
          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
        >
          {departments.map((department) => (
            <option key={department} value={department}>
              {department}
            </option>
          ))}
        </select>
      </div>

      <div className="mt-5">
        <p className="mb-3 text-xs font-bold uppercase tracking-wide text-slate-500">
          Eligibility Match
        </p>

        <div className="space-y-3">
          {[
            { value: "all", label: "All schemes" },
            { value: "high", label: "High match (85%+)" },
            { value: "medium", label: "Medium match (70%+)" },
          ].map((option) => (
            <label
              key={option.value}
              className="flex cursor-pointer items-center gap-3 text-sm text-slate-600"
            >
              <input
                type="radio"
                name="eligibility"
                value={option.value}
                checked={filters.eligibility === option.value}
                onChange={onChange}
                className="h-4 w-4 accent-blue-600"
              />

              {option.label}
            </label>
          ))}
        </div>
      </div>

      <div className="mt-5">
        <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-blue-50 p-4">
          <input
            type="checkbox"
            name="featuredOnly"
            checked={filters.featuredOnly}
            onChange={onChange}
            className="mt-0.5 h-4 w-4 accent-blue-600"
          />

          <span>
            <span className="block text-sm font-bold text-blue-800">
              Recommended only
            </span>

            <span className="mt-1 block text-xs leading-5 text-blue-600">
              Show schemes matched with your profile.
            </span>
          </span>
        </label>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden rounded-3xl border border-slate-200 bg-white p-5 shadow-sm xl:block">
        {content}
      </aside>

      {isMobileOpen && (
        <div className="fixed inset-0 z-[70] xl:hidden">
          <button
            type="button"
            onClick={onMobileClose}
            aria-label="Close filters overlay"
            className="absolute inset-0 bg-slate-950/50"
          />

          <aside className="absolute inset-y-0 right-0 w-full max-w-sm overflow-y-auto bg-white p-5 shadow-2xl">
            <div className="mb-5 flex justify-end">
              <button
                type="button"
                onClick={onMobileClose}
                className="rounded-xl p-2 text-slate-500 hover:bg-slate-100"
                aria-label="Close filters"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {content}
          </aside>
        </div>
      )}
    </>
  );
}

export default SchemeFilters;