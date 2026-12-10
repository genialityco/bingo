import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { EyeIcon, TrophyIcon } from "@heroicons/react/24/solid";
import { CLAIM } from "./ballUtils";

// El backend valida con una pausa deliberada (SANG_BINGO_DELAY_MS en bingoController).
const VALIDATION_MS = 10000;

const STATUS_UI = {
  [CLAIM.VALIDATING]: { label: "Validando", className: "bg-amber-400/15 text-amber-300 ring-amber-400/30" },
  [CLAIM.WINNER]: { label: "Ganador", className: "bg-green-400/15 text-green-300 ring-green-400/30" },
  [CLAIM.NOT_YET]: { label: "Aún no", className: "bg-red-400/15 text-red-300 ring-red-400/30" },
};

// Lista de jugadores que cantaron bingo, el más reciente arriba.
export const ClaimsList = ({ claims, onView }) => {
  if (!claims.length) {
    return (
      <p className="py-3 text-center text-sm text-white/40">
        Cuando un jugador cante ¡Bingo! aparecerá aquí.
      </p>
    );
  }
  return (
    <ul className="flex flex-col gap-1.5">
      <AnimatePresence initial={false}>
        {[...claims].reverse().map((c) => {
          const ui = STATUS_UI[c.status];
          return (
            <motion.li
              key={c.user}
              layout
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="flex items-center gap-3 rounded-xl bg-white/5 px-3 py-2"
            >
              {c.status === CLAIM.WINNER && <TrophyIcon className="h-5 w-5 shrink-0 text-amber-300" />}
              <span className="min-w-0 flex-1 truncate font-semibold text-white">{c.user}</span>
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${ui.className}`}>
                {c.status === CLAIM.VALIDATING && (
                  <span className="mr-1.5 inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-amber-300 align-middle" />
                )}
                {ui.label}
              </span>
              <button
                type="button"
                onClick={() => onView(c.cardboardCode)}
                disabled={!c.cardboardCode}
                title={c.cardboardCode ? "Ver cartón" : "Disponible al terminar la validación"}
                className="rounded-lg p-1.5 text-white/60 hover:bg-white/10 hover:text-white disabled:opacity-30"
              >
                <EyeIcon className="h-4 w-4" />
              </button>
            </motion.li>
          );
        })}
      </AnimatePresence>
    </ul>
  );
};

const CONFETTI_COLORS = ["#fde047", "#f472b6", "#60a5fa", "#34d399", "#f97316", "#a78bfa"];

const Confetti = () => (
  <div className="pointer-events-none absolute inset-0 overflow-hidden">
    {Array.from({ length: 70 }, (_, i) => {
      const left = (i * 37) % 100;
      const delay = (i % 10) * 0.12;
      const dur = 2.4 + (i % 5) * 0.35;
      const w = 6 + (i % 3) * 3;
      return (
        <motion.span
          key={i}
          className="absolute top-0 block"
          style={{
            left: `${left}%`,
            width: w,
            height: w * 1.6,
            backgroundColor: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
            borderRadius: i % 4 === 0 ? "50%" : 2,
          }}
          initial={{ y: "-10vh", rotate: 0, opacity: 1 }}
          animate={{ y: "110vh", rotate: (i % 2 ? 1 : -1) * 720, x: [0, (i % 7) * 8 - 24, 0] }}
          transition={{ duration: dur, delay, repeat: Infinity, ease: "linear" }}
        />
      );
    })}
  </div>
);

// Anuncio a pantalla completa del último "¡Bingo!": se ve en la llamada.
// isMe: el bingo es del jugador que mira la pantalla (textos en segunda persona).
// onView: opcional; sin él no se ofrece "Ver cartón" (vista del jugador).
export const ClaimSpotlight = ({ claim, onClose, onView, isMe = false }) => {
  // "Aún no" se cierra solo; el ganador se queda hasta que el anfitrión lo cierre.
  useEffect(() => {
    if (claim?.status !== CLAIM.NOT_YET) return;
    const t = setTimeout(onClose, 4500);
    return () => clearTimeout(t);
  }, [claim, onClose]);

  return (
    <AnimatePresence>
      {claim && (
        <motion.div
          key="spotlight"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0a0e1f]/80 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          {claim.status === CLAIM.WINNER && <Confetti />}
          <motion.div
            key={`${claim.user}-${claim.status}`}
            className="relative mx-4 w-full max-w-2xl rounded-3xl bg-gradient-to-b from-[#1e2547] to-[#0f1430] px-8 py-10 text-center shadow-2xl ring-1 ring-white/10"
            initial={{ scale: 0.6, y: 40, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            transition={{ type: "spring", stiffness: 220, damping: 18 }}
          >
            {claim.status === CLAIM.VALIDATING && (
              <>
                <motion.p
                  className="bg-gradient-to-r from-amber-200 via-amber-400 to-orange-400 bg-clip-text text-7xl font-black uppercase tracking-tight text-transparent sm:text-8xl"
                  animate={{ scale: [1, 1.06, 1] }}
                  transition={{ duration: 0.9, repeat: Infinity }}
                >
                  ¡Bingo!
                </motion.p>
                <p className="mt-4 text-2xl text-white">
                  {isMe ? (
                    "Cantaste bingo"
                  ) : (
                    <>
                      <span className="font-bold">{claim.user}</span> cantó bingo
                    </>
                  )}
                </p>
                <p className="mt-1 text-white/60">{isMe ? "Estamos revisando tu cartón…" : "Revisando el cartón…"}</p>
                <div className="mx-auto mt-6 h-2 max-w-md overflow-hidden rounded-full bg-white/10">
                  <motion.div
                    className="h-full rounded-full bg-gradient-to-r from-amber-300 to-orange-500"
                    initial={{ width: "0%" }}
                    animate={{ width: "100%" }}
                    transition={{ duration: VALIDATION_MS / 1000, ease: "linear" }}
                  />
                </div>
              </>
            )}

            {claim.status === CLAIM.WINNER && (
              <>
                <motion.div
                  initial={{ rotate: -20, scale: 0 }}
                  animate={{ rotate: 0, scale: 1 }}
                  transition={{ type: "spring", stiffness: 200, damping: 10, delay: 0.1 }}
                >
                  <TrophyIcon className="mx-auto h-24 w-24 text-amber-300 drop-shadow-[0_0_25px_rgba(252,211,77,.6)]" />
                </motion.div>
                <p className="mt-2 text-6xl font-black uppercase text-white sm:text-7xl">
                  {isMe ? "¡Ganaste!" : "¡Ganador!"}
                </p>
                <p className="mt-3 text-3xl font-bold text-amber-300">{isMe ? "¡Felicitaciones!" : claim.user}</p>
              </>
            )}

            {claim.status === CLAIM.NOT_YET && (
              <>
                <p className="text-5xl font-black text-white sm:text-6xl">Todavía no…</p>
                <p className="mt-3 text-xl text-white/70">
                  {isMe ? (
                    "A tu cartón le falta para completar la figura. Revisa las balotas que han salido."
                  ) : (
                    <>
                      Al cartón de <span className="font-semibold text-white">{claim.user}</span> le falta. ¡Seguimos jugando!
                    </>
                  )}
                </p>
              </>
            )}

            <div className="mt-8 flex justify-center gap-3">
              {onView && claim.cardboardCode && (
                <button
                  type="button"
                  onClick={() => onView(claim.cardboardCode)}
                  className="rounded-xl bg-white/10 px-5 py-2.5 font-semibold text-white hover:bg-white/20"
                >
                  Ver cartón
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl bg-white px-5 py-2.5 font-semibold text-gray-900 hover:bg-white/90"
              >
                {claim.status === CLAIM.VALIDATING ? "Ocultar" : "Seguir jugando"}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
