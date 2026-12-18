import { motion, useReducedMotion } from "framer-motion";
import { TrophyIcon } from "@heroicons/react/24/solid";
import { PlayerBingoCard } from "../../pages/playerBingoView/components/PlayerBingoCard";
import { resolveGridStyle } from "../../utils/cardTheme";
import { Confetti } from "./Confetti";

const PARTY = ["#F49A32", "#FBC27D", "#F0EDE5", "#60a5fa", "#34d399", "#f472b6"];

// Colores del evento (fila de letras del cartón) más dorado; si el bingo no los
// personalizó, los de fiesta.
const celebrationColors = (appearance) => {
  const brand = [...new Set(resolveGridStyle(appearance?.grid_style).header_colors)];
  return brand.length >= 3 ? [...brand, "#F49A32", "#ffffff"] : PARTY;
};

const Rays = ({ reduceMotion }) => (
  <motion.div
    aria-hidden="true"
    className="pointer-events-none absolute left-1/2 top-1/2 h-[220vmax] w-[220vmax]"
    style={{
      x: "-50%",
      y: "-50%",
      background: "repeating-conic-gradient(rgba(253,224,71,.13) 0deg 9deg, transparent 9deg 24deg)",
      maskImage: "radial-gradient(circle, #000 0%, transparent 45%)",
      WebkitMaskImage: "radial-gradient(circle, #000 0%, transparent 45%)",
    }}
    animate={reduceMotion ? undefined : { rotate: 360 }}
    transition={{ duration: 60, repeat: Infinity, ease: "linear" }}
  />
);

// Celebración a pantalla completa del ganador (anfitrión y jugadores).
// cells/figureIndexes: cartón ganador con la figura resaltada (opcional).
// rank: puesto (1 = cantó primero); firstWinner: nombre del primero, para los demás puestos.
// meta: hora del canto y balotas; others: ganadores que cantaron después ({ key, user, rank, gap }).
export const WinnerCelebration = ({
  name,
  isMe,
  appearance,
  cells,
  figureIndexes,
  cardboardCode,
  actions,
  rank = 1,
  firstWinner,
  meta,
  others = [],
}) => {
  const reduceMotion = useReducedMotion();
  const side = cells ? Math.sqrt(cells.length) : 0;
  const isFirst = rank <= 1;
  const title = isMe && isFirst ? "¡Ganaste!" : "¡Bingo!";
  const firstName = firstWinner && firstWinner !== name ? firstWinner : "Otro jugador";
  const message = isFirst
    ? isMe
      ? "¡Felicitaciones! Completaste la figura y cantaste antes que nadie."
      : "Completó la figura y cantó antes que nadie."
    : isMe
      ? `Completaste la figura, pero ${firstName} cantó primero.`
      : `También completó la figura, pero ${firstName} cantó primero.`;
  const pop = (delay) => ({
    initial: reduceMotion ? { opacity: 0 } : { opacity: 0, y: 40, scale: 0.7 },
    animate: { opacity: 1, y: 0, scale: 1 },
    transition: { type: "spring", stiffness: 210, damping: 15, delay },
  });

  return (
    <>
      <Rays reduceMotion={reduceMotion} />
      {!reduceMotion && (
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-white"
          initial={{ opacity: 0.6 }}
          animate={{ opacity: 0 }}
          transition={{ duration: 0.7, ease: "easeOut" }}
        />
      )}
      <div className="relative flex max-h-[100dvh] w-full max-w-6xl flex-col items-center gap-5 overflow-y-auto overflow-x-hidden px-4 py-6 lg:flex-row lg:justify-center lg:gap-16">
        <div className="flex min-w-0 max-w-full flex-col items-center text-center">
          <motion.div
            initial={reduceMotion ? { opacity: 0 } : { scale: 0, rotate: -35 }}
            animate={{ scale: 1, rotate: 0, opacity: 1 }}
            transition={{ type: "spring", stiffness: 180, damping: 9, delay: 0.1 }}
          >
            <TrophyIcon
              className={`text-brand drop-shadow-[0_0_35px_rgba(244,154,50,.75)] ${
                cells ? "h-16 w-16 sm:h-24 sm:w-24 lg:h-36 lg:w-36" : "h-28 w-28 lg:h-40 lg:w-40"
              }`}
            />
          </motion.div>
          <h2
            aria-label={title}
            className="mt-2 flex text-5xl font-black uppercase leading-none tracking-tight text-white drop-shadow-[0_6px_0_rgba(0,0,0,.35)] sm:text-7xl lg:text-8xl"
          >
            {[...title].map((letter, i) => (
              <motion.span
                key={i}
                aria-hidden="true"
                initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -90, rotate: i % 2 ? 25 : -25 }}
                animate={{ opacity: 1, y: 0, rotate: 0 }}
                transition={{ type: "spring", stiffness: 300, damping: 13, delay: 0.3 + i * 0.06 }}
              >
                {letter}
              </motion.span>
            ))}
          </h2>
          <motion.span
            {...pop(0.8)}
            className={`mt-4 rounded-full px-4 py-1 text-sm font-bold uppercase tracking-[0.2em] ${
              isFirst ? "bg-brand text-ink-950 shadow-[0_0_30px_rgba(244,154,50,.6)]" : "bg-white/15 text-white"
            }`}
          >
            {isFirst ? "Primer bingo" : `${rank}.º lugar`}
          </motion.span>
          <motion.p
            {...pop(0.9)}
            className="mt-3 max-w-full break-words bg-gradient-to-b from-brand-light to-brand bg-clip-text pb-1 text-3xl font-black leading-tight text-transparent sm:text-5xl lg:text-6xl"
          >
            {name}
          </motion.p>
          <motion.p {...pop(1.05)} className="mt-1 text-lg text-white/80">
            {message}
          </motion.p>
          {meta && (
            <motion.p {...pop(1.1)} className="mt-1 text-sm tabular-nums text-white/50">
              {meta}
            </motion.p>
          )}
          {others.length > 0 && (
            <motion.div {...pop(0.2)} className="mt-4 w-full max-w-md">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-white/50">
                También completaron la figura, pero cantaron después
              </p>
              <ul className="mt-2 flex flex-wrap justify-center gap-2">
                {others.map((o) => (
                  <li key={o.key} className="flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-sm text-white">
                    <span className="font-bold text-white/60">{o.rank}.º</span>
                    <span className="max-w-[12rem] truncate font-semibold">{o.user}</span>
                    {o.gap && <span className="tabular-nums text-white/50">{o.gap}</span>}
                  </li>
                ))}
              </ul>
            </motion.div>
          )}
          <motion.div {...pop(1.3)} className="mt-6 hidden justify-center gap-3 lg:flex">
            {actions}
          </motion.div>
        </div>

        {cells && (
          <motion.div
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, rotateY: 90, scale: 0.8 }}
            animate={{ opacity: 1, rotateY: 0, scale: 1 }}
            transition={{ type: "spring", stiffness: 90, damping: 14, delay: 0.7 }}
            className="pointer-events-none w-[min(78vw,32dvh)] shrink-0 lg:w-[min(52dvh,26rem)]"
            style={{ transformPerspective: 1200 }}
          >
            <PlayerBingoCard
              bingoCard={cells}
              rows={side}
              cols={side}
              bingoAppearance={appearance}
              onMarkSquare={() => {}}
              cardboardCode={cardboardCode}
              highlight={figureIndexes}
              fluid
            />
          </motion.div>
        )}
        <motion.div {...pop(1.3)} className="flex shrink-0 flex-wrap justify-center gap-3 lg:hidden">
          {actions}
        </motion.div>
      </div>
      <Confetti colors={celebrationColors(appearance)} />
    </>
  );
};
