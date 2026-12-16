import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Ball } from "../../../components/Bingo/Ball";
import { ballColor, isLongText } from "../../../components/Bingo/ballUtils";

export const Panel = ({ title, action, children, className = "" }) => (
  <section className={`rounded-3xl bg-[#0a0e1f]/55 p-4 text-white ring-1 ring-white/10 backdrop-blur-md ${className}`}>
    {(title || action) && (
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-white/50">{title}</h2>
        {action}
      </div>
    )}
    {children}
  </section>
);

// Balota pequeña o, si el texto es largo, ficha de color con el texto completo.
export const MiniBallot = ({ ballot, size = 40 }) =>
  isLongText(ballot) ? (
    <span
      className="block max-w-[12rem] truncate rounded-full px-3 py-1.5 text-sm font-bold text-white"
      style={{ backgroundColor: ballColor(ballot) }}
      title={ballot.ballot_value}
    >
      {ballot.ballot_value}
    </span>
  ) : (
    <Ball ballot={ballot} size={size} />
  );

// Franja superior: balota actual, las anteriores y la figura con la que se gana.
// compact: versión baja para celulares, deja el alto de la pantalla al cartón.
export const NowPlaying = ({ current, previous, drawnCount, total, figure, compact = false }) => {
  const reduceMotion = useReducedMotion();
  const shown = compact ? previous.slice(0, 4) : previous;
  return (
    <Panel className={`flex shrink-0 items-center ${compact ? "gap-3 !rounded-2xl !p-2" : "gap-4 !p-4"}`}>
      <div className="relative shrink-0">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={current?._id || "none"}
            initial={reduceMotion ? { opacity: 0 } : { scale: 0.3, rotate: -150, opacity: 0 }}
            animate={{ scale: 1, rotate: 0, opacity: 1 }}
            exit={{ opacity: 0, scale: 0.6, transition: { duration: 0.15 } }}
            transition={{ type: "spring", stiffness: 200, damping: 14 }}
          >
            <Ball ballot={current} size={compact ? 54 : 84} placeholder="—" />
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="min-w-0 flex-1">
        {!(compact && current) && (
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/50">
            {current ? "Balota actual" : "Esperando la primera balota"}
          </p>
        )}
        {current && isLongText(current) && (
          <p className={`truncate font-black leading-tight ${compact ? "text-base" : "text-xl"}`}>{current.ballot_value}</p>
        )}
        <p className={`text-white/70 ${compact ? "text-xs" : "text-sm"}`}>
          <span className={`font-bold text-white tabular-nums ${compact ? "text-sm" : "text-lg"}`}>{drawnCount}</span> de{" "}
          {total} balotas
        </p>
        {shown.length > 0 && (
          <div className={`flex items-center gap-1.5 overflow-hidden ${compact ? "mt-1" : "mt-1.5"}`}>
            {shown.map((b) => (
              <MiniBallot key={b._id} ballot={b} size={compact ? 24 : 30} />
            ))}
          </div>
        )}
      </div>

      {figure && (
        <div className={`flex shrink-0 flex-col items-center gap-1 ${compact ? "w-14" : "w-20"}`}>
          <div
            className={`flex items-center justify-center rounded-xl bg-white p-1 ${compact ? "h-11 w-11" : "h-16 w-16"}`}
            title={`Se gana con: ${figure.title}`}
          >
            <img src={figure.image} alt={figure.title} className="h-full w-full object-contain" />
          </div>
          <span
            className={`w-full truncate text-center font-semibold text-white/70 ${compact ? "text-[10px]" : "text-[11px]"}`}
            title={figure.title}
          >
            {figure.title}
          </span>
        </div>
      )}
    </Panel>
  );
};

// Todas las balotas que han salido, la más reciente primero.
export const DrawnBallots = ({ ballots }) =>
  ballots.length ? (
    <div className="flex flex-wrap gap-2">
      {[...ballots].reverse().map((b) => (
        <MiniBallot key={b._id} ballot={b} size={42} />
      ))}
    </div>
  ) : (
    <p className="py-2 text-center text-sm text-white/40">Aún no ha salido ninguna balota.</p>
  );

// Quién entró a la sala y quién cantó bingo, lo más reciente primero.
export const ActivityFeed = ({ logs }) =>
  logs.length ? (
    <ul className="flex flex-col gap-1.5 text-sm">
      {[...logs].reverse().slice(0, 30).map((log, i) => (
        <li key={logs.length - i} className="rounded-xl bg-white/5 px-3 py-2 text-white/80">
          {log}
        </li>
      ))}
    </ul>
  ) : (
    <p className="py-2 text-center text-sm text-white/40">Sin actividad todavía.</p>
  );

const TOAST_COLORS = {
  info: "bg-[#1e2547] ring-white/15",
  success: "bg-green-700 ring-green-400/40",
  error: "bg-red-700 ring-red-400/40",
  warning: "bg-amber-600 ring-amber-300/40",
};

// Aviso breve arriba de la pantalla (no tapa el cartón).
export const Toast = ({ toast, top = "top-20" }) => (
  <div className={`pointer-events-none fixed inset-x-0 ${top} z-40 flex justify-center px-4`}>
    <AnimatePresence>
      {toast && (
        <motion.div
          key={toast.id}
          className={`pointer-events-auto max-w-md rounded-2xl px-4 py-2.5 text-center text-sm font-semibold text-white shadow-2xl ring-1 ${
            TOAST_COLORS[toast.tone] || TOAST_COLORS.info
          }`}
          initial={{ opacity: 0, y: -16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -16, transition: { duration: 0.2 } }}
        >
          {toast.message}
        </motion.div>
      )}
    </AnimatePresence>
  </div>
);

// Panel que sube desde abajo (celulares): balotas, actividad y opciones del cartón.
export const Sheet = ({ open, onClose, title, children }) => (
  <AnimatePresence>
    {open && (
      <motion.div
        key="sheet"
        className="fixed inset-0 z-[60] flex items-end bg-black/50"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
      >
        <motion.div
          className="max-h-[80dvh] w-full overflow-y-auto rounded-t-3xl bg-[#0f1430] p-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-white ring-1 ring-white/10"
          initial={{ y: "100%" }}
          animate={{ y: 0 }}
          exit={{ y: "100%" }}
          transition={{ type: "tween", duration: 0.25 }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-white/20" />
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-bold">{title}</h2>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-3 py-1.5 text-sm font-semibold text-white/70 hover:bg-white/10"
            >
              Cerrar
            </button>
          </div>
          {children}
        </motion.div>
      </motion.div>
    )}
  </AnimatePresence>
);

// Botón para cantar. ready: el cartón ya completa la figura (se ilumina).
export const BingoButton = ({ onClick, disabled, pending, ready, large }) => (
  <motion.button
    type="button"
    onClick={onClick}
    disabled={disabled}
    whileTap={{ scale: 0.95 }}
    className={`relative w-full overflow-hidden rounded-2xl font-black uppercase tracking-wide shadow-2xl transition-colors disabled:cursor-not-allowed ${
      large ? "py-4 text-3xl" : "py-3 text-2xl"
    } ${
      pending
        ? "bg-white/15 text-white/60"
        : ready
          ? "bg-gradient-to-b from-amber-300 to-orange-500 text-[#451a03] shadow-amber-500/40 ring-4 ring-amber-200/60"
          : "bg-gradient-to-b from-green-500 to-green-700 text-white shadow-green-900/40"
    }`}
  >
    {ready && !pending && (
      <span className="pointer-events-none absolute inset-y-0 left-0 w-1/3 animate-shine bg-gradient-to-r from-transparent via-white/60 to-transparent" />
    )}
    <span className="relative">{pending ? "Revisando…" : "¡Bingo!"}</span>
  </motion.button>
);
