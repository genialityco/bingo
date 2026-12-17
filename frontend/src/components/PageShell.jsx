import { BrandBackdrop, PoweredBy } from "./Brand";

// Fondo común de las páginas de entrada (inicio, unirse, acceso de organizador).
export const PageShell = ({ children }) => (
  <div className="relative flex min-h-[calc(100vh-4rem)] flex-col bg-ink-900">
    <BrandBackdrop />
    <div className="relative flex flex-1 flex-col items-center justify-center px-5 py-12">{children}</div>
    <footer className="relative flex justify-center border-t border-white/5 px-4 py-5">
      <PoweredBy />
    </footer>
  </div>
);

// Tarjeta centrada para formularios cortos.
export const FormCard = ({ title, subtitle, children }) => (
  <div className="k-cut w-full max-w-md bg-ink-800 p-7 [--cut:20px] sm:p-8">
    <h1 className="text-xl font-bold uppercase leading-snug text-white">{title}</h1>
    {subtitle && <p className="mt-1 text-mist">{subtitle}</p>}
    <div className="mt-6">{children}</div>
  </div>
);

// Campo de formulario con etiqueta visible.
export const Field = ({ label, id, ...props }) => (
  <div className="flex flex-col gap-1.5">
    <label htmlFor={id} className="text-sm font-medium text-gray-200">
      {label}
    </label>
    <input
      id={id}
      className="w-full rounded-xl border border-ink-500 px-4 py-2.5 focus:border-brand focus:ring-brand"
      {...props}
    />
  </div>
);

export const FormError = ({ children }) =>
  children ? (
    <p role="alert" className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-200">
      {children}
    </p>
  ) : null;
