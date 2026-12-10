// Fondo común de las páginas de entrada (inicio, unirse, acceso de organizador).
export const PageShell = ({ children }) => (
  <div
    className="min-h-[calc(100vh-4rem)] bg-gray-950 bg-cover bg-center bg-no-repeat"
    style={{ backgroundImage: "url('/fondo.jpeg')" }}
  >
    <div className="min-h-[calc(100vh-4rem)] bg-gray-950/70 flex flex-col items-center justify-center px-4 py-12">
      {children}
    </div>
  </div>
);

// Tarjeta blanca centrada para formularios cortos.
export const FormCard = ({ title, subtitle, children }) => (
  <div className="w-full max-w-md rounded-2xl bg-white p-7 shadow-2xl">
    <h1 className="text-2xl font-bold text-gray-900">{title}</h1>
    {subtitle && <p className="mt-1 text-gray-600">{subtitle}</p>}
    <div className="mt-6">{children}</div>
  </div>
);

// Campo de formulario con etiqueta visible.
export const Field = ({ label, id, ...props }) => (
  <div className="flex flex-col gap-1.5">
    <label htmlFor={id} className="text-sm font-medium text-gray-700">
      {label}
    </label>
    <input
      id={id}
      className="w-full rounded-xl border border-gray-300 px-4 py-2.5 focus:border-indigo-600 focus:ring-indigo-600"
      {...props}
    />
  </div>
);

export const FormError = ({ children }) =>
  children ? (
    <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
      {children}
    </p>
  ) : null;
