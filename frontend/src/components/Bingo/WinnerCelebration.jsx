import { motion, useReducedMotion } from "framer-motion";
import { TrophyIcon } from "@heroicons/react/24/solid";
import { PlayerBingoCard } from "../../pages/playerBingoView/components/PlayerBingoCard";
import { resolveGridStyle } from "../../utils/cardTheme";
import { Confetti } from "./Confetti";

const PARTY = ["#fde047", "#f472b6", "#60a5fa", "#34d399", "#f97316", "#a78bfa"];

// Colores del evento (fila de letras del cartón) más dorado; si el bingo no los
// personalizó, los de fiesta.
const celebrationColors = (appearance) => {
  const brand = [...new Set(resolveGridStyle(appearance?.grid_style).header_colors)];
  return brand.length >= 3 ? [...brand, "#fde047", "#ffffff"] : PARTY;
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
export const WinnerCelebration = ({ name, isMe, appearance, cells, figureIndexes, cardboardCode, actions }) => {
  const reduceMotion = useReducedMotion();
  const side = cells ? Math.sqrt(cells.length) : 0;
  const title = isMe ? "¡Ganaste!" : "¡Bingo!";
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
              className={`text-amber-300 drop-shadow-[0_0_35px_rgba(252,211,77,.75)] ${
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
          <motion.p
            {...pop(0.9)}
            className="mt-4 max-w-full break-words bg-gradient-to-b from-amber-200 to-amber-400 bg-clip-text pb-1 text-3xl font-black leading-tight text-transparent sm:text-5xl lg:text-6xl"
          >
            {name}
          </motion.p>
          <motion.p {...pop(1.05)} className="mt-1 text-lg text-white/80">
            {isMe ? "¡Felicitaciones! Completaste la figura." : "Completó la figura y ganó."}
          </motion.p>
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
