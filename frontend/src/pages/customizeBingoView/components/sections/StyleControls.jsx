// Controles comunes para ajustar estilos en el editor.

// Etiqueta + control en una fila; con stacked, el control va debajo (controles anchos).
export const Field = ({ label, hint, children, stacked = false }) => (
  <div
    className={`flex flex-col gap-3 py-4 first:pt-0 last:pb-0 ${
      stacked ? "" : "sm:flex-row sm:items-center sm:justify-between"
    }`}
  >
    <div className="min-w-0">
      <p className="font-semibold text-gray-900">{label}</p>
      {hint && <p className="text-sm text-gray-500">{hint}</p>}
    </div>
    <div className="flex shrink-0 flex-wrap items-center gap-2">{children}</div>
  </div>
);

export const ColorInput = ({ value, onChange, label }) => (
  <input
    type="color"
    value={value}
    onChange={(e) => onChange(e.target.value)}
    aria-label={label}
    className="h-9 w-9 cursor-pointer rounded-lg border border-gray-300 bg-white p-0.5"
  />
);

export const Slider = ({ value, min, max, step = 1, onChange, unit = "px", label }) => (
  <label className="flex items-center gap-3">
    <input
      type="range"
      aria-label={label}
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="w-36 accent-indigo-600"
    />
    <span className="w-12 text-right text-sm tabular-nums text-gray-600">
      {unit === "%" ? `${Math.round(value * 100)}%` : `${value}${unit}`}
    </span>
  </label>
);
