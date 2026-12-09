const steps = [
  { number: 1, label: "Basic Info" },
  { number: 2, label: "Location" },
  { number: 3, label: "Additional Details" },
  { number: 4, label: "Verify & Finish" },
];

function RegisterProgress({ currentStep }) {
  return (
    <div className="w-full">
      <div className="flex items-start justify-between">
        {steps.map((step, index) => {
          const isActive = currentStep === step.number;
          const isCompleted = currentStep > step.number;

          return (
            <div
              key={step.number}
              className="relative flex flex-1 flex-col items-center"
            >
              {index !== steps.length - 1 && (
                <div
                  className={`absolute left-1/2 top-4 h-0.5 w-full ${
                    isCompleted ? "bg-blue-600" : "bg-slate-200"
                  }`}
                />
              )}

              <div
                className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold transition ${
                  isActive || isCompleted
                    ? "bg-blue-600 text-white"
                    : "border border-slate-300 bg-white text-slate-500"
                }`}
              >
                {isCompleted ? "✓" : step.number}
              </div>

              <p
                className={`mt-2 hidden text-center text-xs font-semibold sm:block ${
                  isActive ? "text-blue-700" : "text-slate-500"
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