import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { PlayIcon, PlayCircleIcon, SparklesIcon, ArrowRightIcon } from "@heroicons/react/24/solid";
import { useAuth } from "../context/AuthContext";
import { PageShell } from "../components/PageShell";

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
      <div className="text-center mb-10">
        <h1 className="text-4xl sm:text-5xl font-extrabold text-white tracking-tight">
          ¡Es hora del bingo!
        </h1>
        <p className="mt-3 text-gray-300 text-base sm:text-lg">
          Únete a una partida o crea la tuya en minutos.
        </p>
      </div>

      {/* Prueba: una partida automática para entender el juego antes de entrar a una sala */}
      <Link
        to="/prueba"
        className="group mb-6 flex w-full max-w-4xl items-center gap-4 rounded-2xl bg-gradient-to-r from-amber-300 to-orange-400 p-5 text-[#451a03] shadow-2xl shadow-orange-500/20 transition hover:brightness-105 active:scale-[0.99] sm:p-6"
      >
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/40">
          <PlayCircleIcon className="h-9 w-9" />
        </span>
        <span className="min-w-0 flex-1 text-left">
          <span className="block text-xl font-black sm:text-2xl">¿Primera vez? Prueba un bingo de práctica</span>
          <span className="block text-sm font-medium text-[#451a03]/80 sm:text-base">
            Las balotas salen solas y te guiamos paso a paso. Sin registrarte, en 2 minutos.
          </span>
        </span>
        <ArrowRightIcon className="hidden h-7 w-7 shrink-0 transition group-hover:translate-x-1 sm:block" />
      </Link>

      <div className="grid gap-6 md:grid-cols-2 w-full max-w-4xl">
        {/* Jugar */}
        <section className="rounded-2xl bg-white/95 p-7 shadow-2xl flex flex-col">
          <div className="flex items-center gap-3 mb-3">
            <span className="rounded-xl bg-green-100 p-2.5">
              <PlayIcon className="h-6 w-6 text-green-700" />
            </span>
            <h2 className="text-2xl font-bold text-gray-900">Jugar un bingo</h2>
          </div>
          <p className="text-gray-600 mb-6">
            Escribe el código de la sala que te compartió el organizador.
          </p>
          <form onSubmit={goToJoin} className="mt-auto flex flex-col gap-3">
            <label htmlFor="home-code" className="sr-only">
              Código de la sala
            </label>
            <input
              id="home-code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Código de la sala"
              autoComplete="off"
              className="w-full rounded-xl border border-gray-300 px-4 py-3 text-center text-lg font-semibold tracking-widest uppercase placeholder:normal-case placeholder:tracking-normal placeholder:font-normal focus:border-green-600 focus:ring-green-600"
            />
            <button
              type="submit"
              className="flex items-center justify-center gap-2 rounded-xl bg-green-600 px-4 py-3 font-semibold text-white shadow-lg shadow-green-600/30 hover:bg-green-500 active:scale-[0.98] transition"
            >
              Entrar a la sala
              <ArrowRightIcon className="h-5 w-5" />
            </button>
          </form>
        </section>

        {/* Crear */}
        <section className="rounded-2xl bg-gray-900/90 p-7 shadow-2xl ring-1 ring-white/10 flex flex-col">
          <div className="flex items-center gap-3 mb-3">
            <span className="rounded-xl bg-indigo-500/20 p-2.5">
              <SparklesIcon className="h-6 w-6 text-indigo-300" />
            </span>
            <h2 className="text-2xl font-bold text-white">Crear un bingo</h2>
          </div>
          <p className="text-gray-300 mb-4">
            Diseña tus cartones, invita a los jugadores y dirige la partida en vivo.
          </p>
          <ul className="text-sm text-gray-400 space-y-1.5 mb-6">
            <li>• Parte de una plantilla o desde cero</li>
            <li>• Comparte un código o un enlace</li>
            <li>• Saca balotas y valida ganadores al instante</li>
          </ul>
          <div className="mt-auto flex flex-col gap-3">
            <Link
              to={isOrganizer ? "/organizador" : "/organizador/registro"}
              className="flex items-center justify-center gap-2 rounded-xl bg-indigo-500 px-4 py-3 font-semibold text-white shadow-lg shadow-indigo-500/30 hover:bg-indigo-400 active:scale-[0.98] transition"
            >
              {isOrganizer ? "Ir a mis bingos" : "Crear mi cuenta gratis"}
              <ArrowRightIcon className="h-5 w-5" />
            </Link>
            {!isOrganizer && (
              <Link
                to="/organizador/ingresar"
                className="text-center text-sm text-gray-300 hover:text-white"
              >
                ¿Ya tienes cuenta? <span className="font-semibold underline">Ingresa</span>
              </Link>
            )}
          </div>
        </section>
      </div>
    </PageShell>
  );
};
