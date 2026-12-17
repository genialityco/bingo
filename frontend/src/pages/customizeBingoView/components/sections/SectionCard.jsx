// Contenedores visuales comunes de las secciones del editor.

export const SectionCard = ({ children, className = "" }) => (
  <section className={`rounded-2xl border border-ink-600 bg-ink-800 p-5 shadow-sm sm:p-6 ${className}`}>
    {children}
  </section>
);

export const SectionTitle = ({ title, hint, action }) => (
  <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
    <div className="min-w-0">
      <h2 className="text-lg font-semibold text-white">{title}</h2>
      {hint && <p className="mt-0.5 max-w-2xl text-sm text-mist">{hint}</p>}
    </div>
    {action}
  </div>
);

// Selector segmentado (Número / Texto / Imagen, formatos, etc.).
export const Segmented = ({ options, value, onChange, size = "md" }) => (
  <div className="inline-flex rounded-xl bg-ink-700 p-1">
    {options.map((opt) => (
      <button
        key={opt.id}
        type="button"
        onClick={() => onChange(opt.id)}
        className={`rounded-lg font-semibold transition ${
          size === "sm" ? "px-3 py-1 text-xs" : "px-3.5 py-1.5 text-sm"
        } ${
          value === opt.id
            ? "bg-brand text-ink-950"
            : "text-mist hover:text-white"
        }`}
      >
        {opt.label}
      </button>
    ))}
  </div>
);
