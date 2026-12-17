import { Link } from "react-router-dom";

const LOGO = "/kinemo/Recurso%204kinemo%20blanco.png";
const ISOTYPE = "/kinemo/Recurso%206isotipo%20blanco.png";
export const KINEMO_URL = "https://kinemo.co";

// Marca del producto: logo de Kinemo + "Bingo".
export const BrandLink = () => (
  <Link to="/" aria-label="Bingo de Kinemo, ir al inicio" className="group flex shrink-0 items-center gap-2.5 sm:gap-3">
    <img src={LOGO} alt="" width="122" height="22" className="h-[18px] w-auto sm:h-[22px]" />
    <span className="h-5 w-0.5 -skew-x-[16deg] bg-brand" />
    <span className="font-display text-sm font-bold uppercase text-white transition group-hover:text-brand sm:text-base">
      Bingo
    </span>
  </Link>
);

// Crédito "Powered by Kinemo" para las pantallas de juego y los pies de página.
export const PoweredBy = ({ className = "" }) => (
  <a
    href={KINEMO_URL}
    target="_blank"
    rel="noreferrer"
    className={`inline-flex items-center gap-2 text-xs text-white/60 transition hover:text-white ${className}`}
  >
    Powered by
    <img src={LOGO} alt="Kinemo" width="78" height="14" className="h-3.5 w-auto" />
  </a>
);

// Anillos e isotipo del fondo, como en la portada de kinemo.co.
export const BrandBackdrop = () => (
  <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
    <div className="k-grid absolute inset-0" />
    {[18, 30, 42, 54].map((size) => (
      <span
        key={size}
        className="absolute right-0 top-0 -translate-y-1/2 translate-x-1/2 rounded-full border border-white/10"
        style={{ width: `${size}rem`, height: `${size}rem` }}
      />
    ))}
    <img src={ISOTYPE} alt="" className="absolute -bottom-40 -left-40 w-[30rem] opacity-[0.035]" />
  </div>
);
