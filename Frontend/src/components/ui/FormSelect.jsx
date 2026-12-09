function FormSelect({
  id,
  name,
  label,
  value,
  onChange,
  options,
  placeholder,
  error,
  icon: Icon,
}) {
  return (
    <div className="group w-full">
      <label
        htmlFor={id}
        className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600 transition-colors duration-200 group-focus-within:text-blue-700"
      >
        {label}
      </label>

      <div
        className={`flex items-center rounded-xl border bg-white px-4 transition-all duration-200 focus-within:shadow-[0_4px_16px_rgba(59,130,246,0.04)] focus-within:ring-4 ${
          error
            ? "border-red-300 focus-within:border-red-500 focus-within:ring-red-100/50"
            : "border-slate-200 focus-within:border-blue-500 focus-within:ring-blue-100/50"
        }`}
      >
        {Icon && (
          <Icon className="h-5 w-5 shrink-0 text-slate-400 group-focus-within:text-blue-600 transition-colors duration-200" />
        )}

        <select
          id={id}
          name={name}
          value={value}
          onChange={onChange}
          className="w-full cursor-pointer border-none bg-transparent px-3 py-3 text-sm text-slate-700 outline-none"
        >
          <option value="" className="text-slate-400">
            {placeholder}
          </option>

          {options.map((option) => (
            <option
              key={option.value}
              value={option.value}
              className="text-slate-800"
            >
              {option.label}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <p className="mt-1.5 text-xs font-semibold text-red-600 tracking-wide">
          {error}
        </p>
      )}
    </div>
  );
}

export default FormSelect;