import {
  Building2,
  Home,
  Landmark,
  LocateFixed,
  MapPin,
  Navigation,
  Route,
} from "lucide-react";

import FormInput from "../../ui/FormInput";
import FormSelect from "../../ui/FormSelect";

const areaTypes = [
  { value: "urban", label: "Urban" },
  { value: "rural", label: "Rural" },
  { value: "semi-urban", label: "Semi Urban" },
];

function LocationStep({
  formData,
  errors,
  onChange,
  onBack,
  onContinue,
  onDetectLocation,
  isDetectingLocation,
})
 {
  return (
    <form onSubmit={onContinue} className="mt-7" noValidate>
      <div className="grid gap-5 md:grid-cols-2">
        <FormInput
          id="houseNumber"
          name="houseNumber"
          label="House / Flat Number"
          value={formData.houseNumber}
          onChange={onChange}
          placeholder="Enter house or flat number"
          error={errors.houseNumber}
          icon={Home}
          autoComplete="address-line1"
        />

        <FormInput
          id="street"
          name="street"
          label="Street / Locality"
          value={formData.street}
          onChange={onChange}
          placeholder="Enter street or locality"
          error={errors.street}
          icon={Route}
          autoComplete="address-line2"
        />

        <FormInput
          id="landmark"
          name="landmark"
          label="Landmark"
          value={formData.landmark}
          onChange={onChange}
          placeholder="Enter nearby landmark"
          error={errors.landmark}
          icon={Landmark}
        />

        <FormInput
          id="pinCode"
          name="pinCode"
          label="PIN Code"
          type="text"
          value={formData.pinCode}
          onChange={onChange}
          placeholder="Enter 6-digit PIN code"
          error={errors.pinCode}
          icon={MapPin}
          autoComplete="postal-code"
          maxLength={6}
        />

        <FormSelect
          id="areaType"
          name="areaType"
          label="Area Type"
          value={formData.areaType}
          onChange={onChange}
          options={areaTypes}
          placeholder="Select area type"
          error={errors.areaType}
          icon={Building2}
        />

        <FormInput
          id="localBody"
          name="localBody"
          label="Village / Ward / Municipality"
          value={formData.localBody}
          onChange={onChange}
          placeholder="Enter village, ward or municipality"
          error={errors.localBody}
          icon={Navigation}
        />
      </div>

      <div className="mt-6 rounded-2xl border border-blue-100 bg-gradient-to-br from-blue-50/70 via-blue-50/30 to-indigo-50/20 p-5 shadow-[0_4px_20px_rgba(59,130,246,0.02)]">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-blue-700 shadow-[0_4px_12px_rgba(0,0,0,0.02)] border border-slate-100">
              <LocateFixed className="h-5 w-5 animate-pulse text-blue-600" />
            </div>

            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Detect current location
              </h2>

              <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                Allow location access to automatically capture your approximate
                coordinates.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onDetectLocation}
            disabled={isDetectingLocation}
            className="shrink-0 rounded-xl bg-white hover:bg-blue-50 text-blue-700 border border-blue-100 px-5 py-3 text-sm font-bold shadow-[0_4px_12px_rgba(59,130,246,0.04)] transition-all duration-200 hover:shadow-[0_4px_16px_rgba(59,130,246,0.08)] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
          >
            {isDetectingLocation ? "Detecting..." : "Use My Location"}
          </button>
        </div>

        {(formData.latitude || formData.longitude) && (
          <div className="mt-4 grid gap-3 rounded-xl bg-white/80 border border-blue-100/50 p-4 text-sm sm:grid-cols-2 shadow-inner">
            <div>
              <span className="text-slate-500 font-medium">Latitude:</span>{" "}
              <span className="font-bold text-blue-700">
                {formData.latitude}
              </span>
            </div>

            <div>
              <span className="text-slate-500 font-medium">Longitude:</span>{" "}
              <span className="font-bold text-blue-700">
                {formData.longitude}
              </span>
            </div>
          </div>
        )}

        {errors.location && (
          <p className="mt-3 text-xs font-semibold text-red-600">{errors.location}</p>
        )}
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

export default LocationStep;