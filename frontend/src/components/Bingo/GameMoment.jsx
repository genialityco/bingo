import { useEffect, useRef } from "react";
import { AnimatePresence, motion, useAnimationControls, useReducedMotion } from "framer-motion";
import { MOMENT } from "./useGameMoment";

// Si el momento de entrada no llega (p. ej. falló la carga), el contenido aparece igual.
const ENTER_FALLBACK_MS = 1500;

// Envuelve la balotera, el tablero o el cartón: entra con un resorte y rebota como
// gelatina al empezar o reiniciar la partida.
// waitForEnter: empieza oculto hasta el momento de entrada.
// delay: para que varios bloques no reboten exactamente a la vez.
export const ElasticPulse = ({ moment, waitForEnter = false, delay = 0, className = "", children }) => {
  const controls = useAnimationControls();
  const reduceMotion = useReducedMotion();
  const shown = useRef(!waitForEnter);
  const id = moment?.id;
  const kind = moment?.kind;

  useEffect(() => {
    if (!id) return;
    shown.current = true;
    if (reduceMotion) {
      controls.set({ opacity: 0.3 });
      controls.start({ opacity: 1, scale: 1, transition: { duration: 0.4, delay } });
      return;
    }
    if (kind === MOMENT.ENTER) {
      controls.set({ opacity: 0, scale: 0.55, rotate: -3 });
      controls.start({
        opacity: 1,
        scale: 1,
        rotate: 0,
        transition: { type: "spring", stiffness: 230, damping: 10, mass: 0.9, delay },
      });
      return;
    }
    // Empezar o reiniciar: se encoge, se pasa de tamaño y rebota hasta quedar quieto.
    controls.start({
      opacity: 1,
      scale: [1, 0.82, 1.1, 0.95, 1.03, 0.99, 1],
      rotate: kind === MOMENT.RESTART ? [0, -3, 3, -1.5, 0.8, 0, 0] : 0,
      transition: { duration: 1.1, times: [0, 0.18, 0.42, 0.6, 0.76, 0.9, 1], ease: "easeInOut", delay },
    });
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!waitForEnter) return;
    const t = setTimeout(() => {
      if (!shown.current) controls.start({ opacity: 1, scale: 1, transition: { duration: 0.3 } });
    }, ENTER_FALLBACK_MS);
    return () => clearTimeout(t);
  }, [waitForEnter, controls]);

  return (
    <motion.div
      initial={waitForEnter ? { opacity: 0, scale: 0.55 } : false}
      animate={controls}
      className={className}
    >
      {children}
    </motion.div>
  );
};

const COPY = {
  [MOMENT.ENTER]: { eyebrow: "Entrando a la sala", title: "¡Bingo!" },
  [MOMENT.START]: { eyebrow: "Sale la primera balota", title: "¡Empieza el bingo!" },
  [MOMENT.RESTART]: { eyebrow: "El tablero vuelve a cero", title: "¡Nueva partida!" },
};

// Título que cae letra por letra; por palabras para que en el celular parta entre palabras.
const BouncyTitle = ({ text, reduceMotion }) => {
  // Un nombre de sala largo entra completo: letra por letra tardaría demasiado.
  const perLetter = !reduceMotion && text.length <= 26;
  let index = 0;
  return (
    <span aria-hidden="true">
      {text.split(" ").map((word, w) => (
        <span key={w} className="mx-[0.12em] inline-block whitespace-nowrap">
          {perLetter
            ? [...word].map((letter) => {
                const i = index++;
                return (
                  <motion.span
                    key={i}
                    className="inline-block"
                    initial={{ opacity: 0, y: "-0.9em", scale: 0.3, rotate: i % 2 ? 18 : -18 }}
                    animate={{ opacity: 1, y: 0, scale: 1, rotate: 0 }}
                    transition={{ type: "spring", stiffness: 420, damping: 12, delay: 0.12 + i * 0.035 }}
                  >
                    {letter}
                  </motion.span>
                );
              })
            : word}
        </span>
      ))}
    </span>
  );
};

// Letrero a pantalla completa, como en los juegos al empezar un nivel. No bloquea clics.
export const GameBanner = ({ moment }) => {
  const reduceMotion = useReducedMotion();
  const copy = moment && { ...COPY[moment.kind], ...(moment.title && { title: moment.title }), ...(moment.eyebrow && { eyebrow: moment.eyebrow }) };
  const isEnter = moment?.kind === MOMENT.ENTER;

  return (
    <AnimatePresence>
      {moment && (
        <motion.div
          key={moment.id}
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center overflow-hidden px-3"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.35 } }}
        >
          <div className="absolute inset-0 bg-[radial-gradient(circle,rgba(12,12,14,.45)_0%,rgba(12,12,14,.85)_75%)]" />

          {!reduceMotion &&
            [0, 0.22].map((delay) => (
              <motion.div
                key={delay}
                aria-hidden="true"
                className="absolute h-[60vmin] w-[60vmin] rounded-full border-2 border-brand"
                initial={{ scale: 0.15, opacity: 0.9 }}
                animate={{ scale: 2.8, opacity: 0 }}
                transition={{ duration: 1.1, ease: "easeOut", delay }}
              />
            ))}

          {/* Franja inclinada detrás del texto */}
          <motion.div
            aria-hidden="true"
            className="absolute inset-x-0 h-[clamp(7.5rem,34vw,15rem)] -skew-y-3 border-y-2 border-brand/80 bg-gradient-to-r from-ink-950/30 via-ink-900/95 to-ink-950/30"
            initial={reduceMotion ? { opacity: 0 } : { scaleX: 0 }}
            animate={reduceMotion ? { opacity: 1 } : { scaleX: 1 }}
            transition={{ type: "spring", stiffness: 210, damping: 22 }}
          />

          <div className="relative w-full max-w-5xl text-center">
            <motion.p
              className="k-eyebrow justify-center text-[clamp(0.7rem,2.6vw,1rem)]"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.08 }}
            >
              {copy.eyebrow}
            </motion.p>
            <h2
              aria-label={copy.title}
              className={`mt-2 break-words font-display font-black uppercase leading-[0.95] text-white drop-shadow-[0_5px_0_rgba(244,154,50,.55)] ${
                isEnter ? "text-[clamp(1.9rem,8.5vw,5.5rem)]" : "text-[clamp(2.3rem,11vw,7.5rem)]"
              }`}
            >
              <BouncyTitle text={copy.title} reduceMotion={reduceMotion} />
            </h2>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
