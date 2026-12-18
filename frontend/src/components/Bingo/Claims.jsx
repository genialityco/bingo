import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { EyeIcon, TrophyIcon } from "@heroicons/react/24/solid";
import { CLAIM } from "./ballUtils";
import { WinnerCelebration } from "./WinnerCelebration";
import { claimKey, claimMeta, formatClock, formatGap, gapFrom, orderClaims, ordinal, rankedWinners } from "./claimUtils";

// El backend valida con una pausa deliberada (SANG_BINGO_DELAY_MS en bingoController).
const VALIDATION_MS = 10000;

const STATUS_UI = {
  [CLAIM.VALIDATING]: { label: "Validando", className: "bg-brand/15 text-brand ring-brand/30" },
  [CLAIM.WINNER]: { label: "Ganador", className: "bg-green-400/15 text-green-300 ring-green-400/30" },
  [CLAIM.NOT_YET]: { label: "Aún no", className: "bg-red-400/15 text-red-300 ring-red-400/30" },
};

const ViewButton = ({ code, onView }) => (
  <button
    type="button"
    onClick={() => onView(code)}
    disabled={!code}
    title={code ? "Ver cartón" : "Disponible al terminar la validación"}
    aria-label="Ver cartón"
    className="shrink-0 rounded-lg p-1.5 text-white/60 hover:bg-white/10 hover:text-white disabled:opacity-30"
  >
    <EyeIcon className="h-4 w-4" />
  </button>
);

// Podio: el primero en cantar resaltado; los demás que completaron la figura, debajo.
const Winners = ({ winners, onView }) => {
  const [first, ...rest] = winners;
  return (
    <div className="mb-3 flex flex-col gap-1.5">
      <motion.div
        layout
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="k-cut flex items-center gap-3 bg-gradient-to-r from-brand/30 to-brand/10 px-3 py-2.5 ring-1 ring-brand/60"
      >
        <TrophyIcon className="h-8 w-8 shrink-0 text-brand drop-shadow-[0_0_12px_rgba(244,154,50,.7)]" />
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-brand">Primer bingo · ganador</p>
          <p className="truncate font-display text-lg font-bold leading-tight text-white">{first.user}</p>
          <p className="truncate text-xs text-white/60">{claimMeta(first)}</p>
        </div>
        <ViewButton code={first.cardboardCode} onView={onView} />
      </motion.div>
      {rest.map((c) => (
        <motion.div
          key={claimKey(c)}
          layout
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          className="flex items-center gap-3 rounded-xl bg-white/5 px-3 py-1.5 ring-1 ring-white/10"
        >
          <span className="w-8 shrink-0 text-center font-display text-sm font-bold text-white/70">{ordinal(c.rank)}</span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-white">{c.user}</p>
            <p className="truncate text-[11px] text-white/50">
              También completó la figura{formatGap(gapFrom(first, c)) && ` · ${formatGap(gapFrom(first, c))} después`}
            </p>
          </div>
          <ViewButton code={c.cardboardCode} onView={onView} />
        </motion.div>
      ))}
    </div>
  );
};

// Ganadores arriba y, debajo, todos los cantos en el orden en que llegaron.
export const ClaimsList = ({ claims, onView }) => {
  if (!claims.length) {
    return (
      <p className="py-3 text-center text-sm text-white/40">
        Cuando un jugador cante ¡Bingo! aparecerá aquí.
      </p>
    );
  }
  const ordered = orderClaims(claims);
  const winners = rankedWinners(claims);
  const firstWinnerKey = winners[0] && claimKey(winners[0]);
  const firstClaim = ordered[0];
  return (
    <>
      {winners.length > 0 && <Winners winners={winners} onView={onView} />}
      <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-white/40">Orden en que cantaron</p>
      <ol className="flex flex-col gap-1.5">
        <AnimatePresence initial={false}>
          {ordered.map((c, i) => {
            const ui = STATUS_UI[c.status];
            const isFirstWinner = claimKey(c) === firstWinnerKey;
            const gap = i > 0 ? formatGap(gapFrom(firstClaim, c)) : "";
            return (
              <motion.li
                key={claimKey(c)}
                layout
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                className={`flex items-center gap-3 rounded-xl px-3 py-2 ${
                  isFirstWinner ? "bg-brand/15 ring-1 ring-brand/50" : "bg-white/5"
                }`}
              >
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold tabular-nums ${
                    isFirstWinner ? "bg-brand text-ink-950" : "bg-white/10 text-white/70"
                  }`}
                >
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold leading-tight text-white">{c.user}</p>
                  {c.claimedAt != null && (
                    <p className="truncate text-[11px] tabular-nums text-white/45">
                      {formatClock(c.claimedAt)}
                      {gap && <span className="text-white/70"> · {gap}</span>}
                      {c.ballotsDrawn != null && ` · ${c.ballotsDrawn} balotas`}
                    </p>
                  )}
                </div>
                <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${ui.className}`}>
                  {c.status === CLAIM.VALIDATING && (
                    <span className="mr-1.5 inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-brand align-middle" />
                  )}
                  {c.status === CLAIM.WINNER && c.rank > 1 ? `${ordinal(c.rank)} lugar` : ui.label}
                </span>
                <ViewButton code={c.cardboardCode} onView={onView} />
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ol>
    </>
  );
};

// Cantos que se están revisando a la vez, en orden de llegada.
const ValidationQueue = ({ queue }) => {
  const first = queue[0];
  return (
    <div className="mx-auto mt-6 max-w-md text-left">
      <p className="mb-2 text-center text-sm font-semibold text-white/70">
        Cantaron {queue.length} jugadores casi al tiempo. Gana quien cantó primero:
      </p>
      <ol className="flex flex-col gap-1.5">
        {queue.map((c, i) => (
          <li
            key={claimKey(c)}
            className={`flex items-center gap-3 rounded-xl px-3 py-2 ${i === 0 ? "bg-brand/15 ring-1 ring-brand/50" : "bg-white/5"}`}
          >
            <span
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                i === 0 ? "bg-brand text-ink-950" : "bg-white/10 text-white/70"
              }`}
            >
              {i + 1}
            </span>
            <span className="min-w-0 flex-1 truncate font-semibold text-white">{c.user}</span>
            <span className="shrink-0 text-xs tabular-nums text-white/60">
              {i === 0 ? formatClock(c.claimedAt) : formatGap(gapFrom(first, c))}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
};

// Anuncio a pantalla completa del último "¡Bingo!": se ve en la llamada.
// isMe: el bingo es del jugador que mira la pantalla (textos en segunda persona).
// onView: opcional; sin él no se ofrece "Ver cartón" (vista del jugador).
// appearance, cells y figureIndexes: cartón ganador que se muestra en la celebración.
// winnerMs: cierra solo el anuncio de un ganador (jugadores que siguen en la partida).
// winnerActions: botones propios para la celebración del ganador (en lugar de "Seguir jugando").
// validationMs: duración de la barra de "Revisando" (la partida de prueba valida más rápido).
// queue: cantos que se validan a la vez, en orden (anfitrión); others: ganadores que
// cantaron después del que se celebra.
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
  queue = [],
  others = [],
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
        className="k-btn px-5 py-2.5"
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
            isWinner ? "bg-ink-950/95" : "bg-ink-950/80 backdrop-blur-sm"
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
              rank={claim.rank || 1}
              firstWinner={claim.firstWinner}
              meta={claimMeta(claim)}
              others={others.map((c) => ({
                key: claimKey(c),
                user: c.user,
                rank: c.rank,
                gap: formatGap(gapFrom(claim, c)),
              }))}
            />
          ) : (
            <motion.div
              key={`${claimKey(claim)}-${claim.status}`}
              className="relative mx-4 max-h-[100dvh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-gradient-to-b from-ink-800 to-ink-900 px-8 py-10 text-center shadow-2xl ring-1 ring-white/10"
              initial={{ scale: 0.6, y: 40, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              transition={{ type: "spring", stiffness: 220, damping: 18 }}
            >
              {claim.status === CLAIM.VALIDATING && (
                <>
                  <motion.p
                    className="bg-gradient-to-r from-brand-light via-brand to-brand bg-clip-text text-7xl font-black uppercase tracking-tight text-transparent sm:text-8xl"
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
                      className="h-full rounded-full bg-gradient-to-r from-brand-light to-brand"
                      initial={{ width: "0%" }}
                      animate={{ width: "100%" }}
                      transition={{ duration: validationMs / 1000, ease: "linear" }}
                    />
                  </div>
                  {queue.length > 1 && <ValidationQueue queue={queue} />}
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
