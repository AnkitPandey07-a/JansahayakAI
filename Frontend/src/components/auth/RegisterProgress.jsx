const steps = [
  { number: 1, label: "Basic Info" },
  { number: 2, label: "Location" },
  { number: 3, label: "Additional Details" },
  { number: 4, label: "Verify & Finish" },
];

function RegisterProgress({ currentStep }) {
  return (
    <div className="w-full select-none">
      <div className="flex items-center justify-between">
        {steps.map((step, index) => {
          const isActive = currentStep === step.number;
          const isCompleted = currentStep > step.number;

          return (
            <div
              key={step.number}
              className="relative flex flex-1 flex-col items-center"
            >
              {/* Connector line */}
              {index !== steps.length - 1 && (
                <div className="absolute left-1/2 right-[-50%] top-5 h-[3px] bg-slate-100 rounded-full -translate-y-1/2">
                  <div
                    className="h-full bg-gradient-to-r from-blue-600 to-indigo-600 rounded-full transition-all duration-500 ease-out"
                    style={{ width: isCompleted ? "100%" : "0%" }}
                  />
                </div>
              )}

              {/* Step indicator node */}
              <div
                className={`relative z-10 flex h-10 w-10 items-center justify-center rounded-full text-sm font-bold shadow-sm transition-all duration-500 ${
                  isCompleted
                    ? "bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-blue-500/10"
                    : isActive
                    ? "bg-white border-2 border-blue-600 text-blue-700 ring-4 ring-blue-50"
                    : "border border-slate-200 bg-white text-slate-400"
                }`}
              >
                {isCompleted ? (
                  <span className="text-base font-extrabold">✓</span>
                ) : (
                  step.number
                )}
              </div>

              {/* Label */}
              <p
                className={`mt-2.5 hidden text-center text-xs font-bold tracking-tight transition-colors duration-300 sm:block ${
                  isActive
                    ? "text-blue-700 uppercase"
                    : isCompleted
                    ? "text-slate-800"
                    : "text-slate-400"
                }`}
              >
                {step.label}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default RegisterProgress;