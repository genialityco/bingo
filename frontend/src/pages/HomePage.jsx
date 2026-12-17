import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { PlayIcon, ArrowRightIcon, CheckIcon } from "@heroicons/react/24/solid";
import { useAuth } from "../context/AuthContext";
import { PageShell } from "../components/PageShell";

// Balotas decorativas de la portada, con los colores de cada columna (ver ballUtils).
const HERO_BALLS = [
  { text: "B7", color: "#2563eb", className: "right-[6%] top-0 w-[34%]" },
  { text: "O62", color: "#ea580c", className: "left-[4%] top-[16%] w-[46%]" },
  { text: "N31", color: "#7c3aed", className: "bottom-[8%] right-0 w-[40%]" },
  { text: "G54", color: "#16a34a", className: "bottom-0 left-[20%] w-[28%]" },
];

const HeroBalls = () => (
  <div aria-hidden="true" className="relative hidden aspect-square w-full max-w-sm justify-self-end lg:block">
    {HERO_BALLS.map(({ text, color, className }) => (
      <span
        key={text}
        className={`absolute flex aspect-square items-center justify-center rounded-full shadow-2xl shadow-black/60 ${className}`}
        style={{
          containerType: "inline-size",
          background: `radial-gradient(circle at 32% 26%, rgba(255,255,255,.75), transparent 24%), radial-gradient(circle at 40% 35%, ${color}, #0B0E16 135%)`,
        }}
      >
        <span className="flex h-[54%] w-[54%] items-center justify-center rounded-full bg-cream font-display text-[17cqw] font-extrabold text-ink-950">
          {text}
        </span>
      </span>
    ))}
  </div>
);

// Inicio: dos caminos. Jugar (con el código de una sala) o crear un bingo
// (organizador, que también es el anfitrión de la partida).
export const HomePage = () => {
  const navigate = useNavigate();
  const { isOrganizer } = useAuth();
  const [code, setCode] = useState("");

  const goToJoin = (e) => {
    e.preventDefault();
    const clean = code.trim();
    navigate(clean ? `/jugar?codigo=${encodeURIComponent(clean)}` : "/jugar");
  };

  return (
    <PageShell>
      <div className="w-full max-w-5xl">
        <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="pl-5">
            <p className="k-eyebrow">Kinemo · Bingo en línea</p>
            <h1 className="k-slash mt-5 text-[clamp(1.9rem,6vw,3.5rem)] font-bold uppercase leading-[1.14] text-white">
              ¡Es hora del bingo!
            </h1>
            <p className="mt-5 max-w-lg text-base leading-relaxed text-cream sm:text-lg">
              Únete a una partida o crea la tuya en minutos, para jugar en persona o a distancia.
            </p>
            {/* Prueba: una partida automática para entender el juego antes de entrar a una sala */}
            <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3">
              <Link
                to="/prueba"
                className="inline-flex items-center gap-2 border border-white/45 px-6 py-3.5 font-display text-xs font-bold uppercase text-white transition hover:bg-white hover:text-ink-950"
              >
                <PlayIcon className="h-4 w-4" />
                Partida de práctica
              </Link>
              <p className="text-sm text-mist">¿Primera vez? Te guiamos, sin registrarte.</p>
            </div>
          </div>
          <HeroBalls />
        </div>

        <div className="mt-12 grid gap-5 md:grid-cols-2">
          {/* Jugar */}
          <section className="k-cut flex flex-col bg-brand p-7 text-ink-950 [--cut:22px] sm:p-8">
            <h2 className="text-xl font-bold uppercase sm:text-2xl">Jugar un bingo</h2>
            <p className="mb-6 mt-3">Escribe el código de la sala que te compartió el organizador.</p>
            <form onSubmit={goToJoin} className="mt-auto flex flex-col gap-3">
              <label htmlFor="home-code" className="sr-only">
                Código de la sala
              </label>
              <input
                id="home-code"
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Código de la sala"
                autoComplete="off"
                className="w-full border-0 px-4 py-3.5 text-center text-lg font-semibold uppercase tracking-widest placeholder:font-normal placeholder:normal-case placeholder:tracking-normal focus:ring-2 focus:ring-white"
              />
              <button type="submit" className="k-btn gap-2 !bg-white px-4 py-4 hover:!bg-ink-950 hover:text-white">
                Entrar a la sala
                <ArrowRightIcon className="h-4 w-4" />
              </button>
            </form>
          </section>

          {/* Crear */}
          <section className="k-cut flex flex-col bg-ink-700 p-7 [--cut:22px] sm:p-8">
            <h2 className="text-xl font-bold uppercase text-white sm:text-2xl">Crear un bingo</h2>
            <p className="mb-4 mt-3 text-cream">
              Diseña tus cartones, invita a los jugadores y dirige la partida en vivo.
            </p>
            <ul className="mb-6 space-y-2 text-sm text-cream/80">
              {[
                "Parte de una plantilla o desde cero",
                "Comparte un código o un enlace",
                "Saca balotas y valida ganadores al instante",
              ].map((item) => (
                <li key={item} className="flex gap-2.5">
                  <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
                  {item}
                </li>
              ))}
            </ul>
            <div className="mt-auto flex flex-col gap-3">
              <Link
                to={isOrganizer ? "/organizador" : "/organizador/registro"}
                className="k-btn gap-2 px-4 py-4"
              >
                {isOrganizer ? "Ir a mis bingos" : "Crear mi cuenta gratis"}
                <ArrowRightIcon className="h-4 w-4" />
              </Link>
              {!isOrganizer && (
                <Link to="/organizador/ingresar" className="text-center text-sm text-cream/80 hover:text-white">
                  ¿Ya tienes cuenta? <span className="font-semibold text-brand underline">Ingresa</span>
                </Link>
              )}
            </div>
          </section>
        </div>
      </div>
    </PageShell>
  );
};
