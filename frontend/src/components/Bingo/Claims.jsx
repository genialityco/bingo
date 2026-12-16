import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { EyeIcon, TrophyIcon } from "@heroicons/react/24/solid";
import { CLAIM } from "./ballUtils";
import { WinnerCelebration } from "./WinnerCelebration";

// El backend valida con una pausa deliberada (SANG_BINGO_DELAY_MS en bingoController).
const VALIDATION_MS = 10000;

// Un canto se identifica por su cartón: dos jugadores pueden usar el mismo nombre.
export const claimKey = (claim) => claim.cardboardCode || claim.user;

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
              key={claimKey(c)}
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

// Anuncio a pantalla completa del último "¡Bingo!": se ve en la llamada.
// isMe: el bingo es del jugador que mira la pantalla (textos en segunda persona).
// onView: opcional; sin él no se ofrece "Ver cartón" (vista del jugador).
// appearance, cells y figureIndexes: cartón ganador que se muestra en la celebración.
// winnerMs: cierra solo el anuncio de un ganador (jugadores que siguen en la partida).
// winnerActions: botones propios para la celebración del ganador (en lugar de "Seguir jugando").
// validationMs: duración de la barra de "Revisando" (la partida de prueba valida más rápido).
export const ClaimSpotlight = ({
  claim,
  onClose,
  onView,
  isMe = false,
  appearance,
  cells,
  figureIndexes,
  winnerMs,
  validationMs = VALIDATION_MS,
  winnerActions,
}) => {
  // "Aún no" se cierra solo; el ganador se queda hasta que el anfitrión lo cierre.
  useEffect(() => {
    const ms = { [CLAIM.NOT_YET]: 4500, [CLAIM.WINNER]: winnerMs }[claim?.status];
    if (!ms) return;
    const t = setTimeout(onClose, ms);
    return () => clearTimeout(t);
  }, [claim, onClose, winnerMs]);

  const isWinner = claim?.status === CLAIM.WINNER;
  const actions = claim && (
    <>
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
    </>
  );

  return (
    <AnimatePresence>
      {claim && (
        <motion.div
          key="spotlight"
          role="dialog"
          aria-label="Resultado del bingo"
          className={`fixed inset-0 z-50 flex items-center justify-center overflow-hidden ${
            isWinner ? "bg-[#0a0e1f]/95" : "bg-[#0a0e1f]/80 backdrop-blur-sm"
          }`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          {isWinner ? (
            <WinnerCelebration
              key={claimKey(claim)}
              name={claim.user}
              isMe={isMe}
              appearance={appearance}
              cells={cells}
              figureIndexes={figureIndexes}
              cardboardCode={claim.cardboardCode}
              actions={winnerActions || actions}
            />
          ) : (
            <motion.div
              key={`${claimKey(claim)}-${claim.status}`}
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
                      transition={{ duration: validationMs / 1000, ease: "linear" }}
                    />
                  </div>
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

              <div className="mt-8 flex justify-center gap-3">{actions}</div>
            </motion.div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
};
