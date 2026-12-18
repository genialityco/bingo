import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { JoinQr } from "../../../components/Bingo/JoinQr";
import { Ball } from "../../../components/Bingo/Ball";
import { ballColor, isLongText } from "../../../components/Bingo/ballUtils";

// Intervalos del sorteo: una mezcla corta (~1 s) y tranquila que frena al final.
const SHUFFLE_STEPS = [90, 100, 115, 135, 160, 195, 240];
const PREVIOUS_SHOWN = 6;
// La primera balota espera a que pase el letrero de "¡Empieza el bingo!".
const START_LEAD_MS = 1500;

// Tamaño de la balota principal según la pantalla (que quepa en una llamada a 16:9).
const useHeroSize = () => {
  const calc = () =>
    Math.round(Math.max(160, Math.min(window.innerHeight * 0.4, window.innerWidth * 0.28, 420)));
  const [size, setSize] = useState(calc);
  useEffect(() => {
    const onResize = () => setSize(calc());
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  return size;
};

// Partículas que salen de la balota al revelarse.
const Burst = ({ color, size }) => {
  const parts = Array.from({ length: 16 }, (_, i) => {
    const angle = (i / 16) * Math.PI * 2;
    const dist = size * (0.75 + (i % 3) * 0.12);
    return { x: Math.cos(angle) * dist, y: Math.sin(angle) * dist, s: 8 + (i % 4) * 4 };
  });
  return (
    <div className="pointer-events-none absolute left-1/2 top-1/2">
      {parts.map((p, i) => (
        <motion.span
          key={i}
          className="absolute rounded-full"
          style={{
            width: p.s,
            height: p.s,
            marginLeft: -p.s / 2,
            marginTop: -p.s / 2,
            backgroundColor: i % 2 ? color : "#FBC27D",
          }}
          initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
          animate={{ x: p.x, y: p.y, opacity: 0, scale: 0.3 }}
          transition={{ duration: 0.9, ease: "easeOut", delay: 0.05 }}
        />
      ))}
    </div>
  );
};

// Logo de la marca. plate: sobre una placa blanca (logos oscuros en la pantalla oscura).
const BrandLogo = ({ src, plate, maxHeight }) => (
  <div
    className={`relative z-10 flex w-full items-center justify-center ${
      plate ? "rounded-2xl bg-white p-3 shadow-xl" : ""
    }`}
  >
    <img
      src={src}
      alt="Logo de la marca"
      className="max-w-full object-contain drop-shadow-lg"
      style={{ maxHeight }}
      draggable={false}
    />
  </div>
);

// Columna de logos a un lado de la balota (siempre ocupa su lugar para que la balota
// quede centrada, aunque esté vacía).
const LogoColumn = ({ logos, plate, heroSize }) => (
  <div className="hidden w-[22%] max-w-[15rem] shrink-0 flex-col items-center justify-center gap-5 xl:flex">
    {logos.map((src, i) => (
      <BrandLogo key={i} src={src} plate={plate} maxHeight={heroSize * (logos.length > 1 ? 0.42 : 0.6)} />
    ))}
  </div>
);

// Escenario principal: balota actual, sorteo animado y últimas balotas.
// logos: hasta 3 imágenes de la marca a los lados de la balota (1: izquierda;
// 2: una a cada lado; 3: dos a la izquierda y una a la derecha). En pantallas
// angostas pasan a una fila debajo de la balota.
export const DrawStage = ({
  current,
  remaining,
  history,
  drawnCount,
  total,
  onPick,
  joinUrl,
  onShowQr,
  sounds,
  logos = [],
  logosPlate = false,
  onStart,
}) => {
  const heroSize = useHeroSize();
  const reduceMotion = useReducedMotion();
  const [phase, setPhase] = useState("idle"); // idle | shuffling
  const [flicker, setFlicker] = useState(null);
  const [revealKey, setRevealKey] = useState(0);
  const timers = useRef([]);
  // Por ref: silenciar a mitad de un sorteo tiene efecto inmediato.
  const soundsRef = useRef(sounds);
  soundsRef.current = sounds;

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const draw = useCallback(() => {
    if (phase !== "idle" || remaining.length === 0) return;
    setPhase("shuffling");
    const random = () => remaining[Math.floor(Math.random() * remaining.length)];
    const steps = reduceMotion ? [400] : SHUFFLE_STEPS;
    const first = drawnCount === 0 && !!onStart;
    if (first) onStart();
    let elapsed = first ? START_LEAD_MS : 0;
    steps.forEach((ms, i) => {
      elapsed += ms;
      timers.current.push(
        setTimeout(() => {
          setFlicker(random());
          soundsRef.current?.tick(i / steps.length);
        }, elapsed)
      );
    });
    timers.current.push(
      setTimeout(async () => {
        const picked = random();
        setFlicker(null);
        soundsRef.current?.reveal();
        setRevealKey((k) => k + 1);
        setPhase("idle");
        await onPick(picked);
      }, elapsed + 250)
    );
  }, [phase, remaining, onPick, reduceMotion, drawnCount, onStart]);

  // Barra espaciadora o Enter = sacar balota (salvo escribiendo o con un diálogo abierto).
  useEffect(() => {
    const onKey = (e) => {
      if (e.code !== "Space" && e.code !== "Enter") return;
      const tag = e.target?.tagName;
      if (["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(tag)) return;
      if (document.querySelector('[role="dialog"]')) return;
      e.preventDefault();
      draw();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [draw]);

  const brand = (logos || []).filter(Boolean).slice(0, 3);
  const leftLogos = brand.length === 3 ? [brand[0], brand[2]] : brand.slice(0, 1);
  const rightLogos = brand.slice(1, 2);
  const shuffling = phase === "shuffling";
  const shown = shuffling ? flicker : current;
  const color = ballColor(shown);
  // Antes de la primera balota, su lugar lo ocupa el QR para entrar a la sala.
  const waiting = !shuffling && !current && !!joinUrl;
  const longText = isLongText(shown);
  // Las fichas de texto ocupan más que las balotas: se muestran menos.
  const shownCount = history.some(isLongText) ? 4 : PREVIOUS_SHOWN;
  const previous = history.slice(0, -1).slice(-shownCount).reverse();
  // Sin valores (o mientras carga el bingo) no hay nada que sacar, pero tampoco "ya salieron todas".
  const empty = total === 0;
  const finished = !empty && remaining.length === 0;
  // Muestra repartida entre las que quedan, para que el anillo mezcle colores.
  const ringSample = Array.from({ length: Math.min(10, remaining.length) }, (_, i) =>
    remaining[Math.floor((i * remaining.length) / Math.min(10, remaining.length))]
  );

  return (
    <div className="flex h-full min-h-0 flex-col items-center justify-between gap-4">
      <div className="flex w-full items-center justify-between text-sm text-white/60">
        <span className="font-semibold uppercase tracking-[0.2em]">
          {shuffling ? "Sorteando…" : current ? "Balota actual" : waiting ? "Escanea para entrar" : "Listos para empezar"}
        </span>
        <span className="tabular-nums">
          <span className="text-2xl font-bold text-white">{drawnCount}</span> / {total}
        </span>
      </div>

      <div className="flex w-full flex-1 items-center gap-4">
      {brand.length > 0 && <LogoColumn logos={leftLogos} plate={logosPlate} heroSize={heroSize} />}
      {/* Balota principal */}
      <div className="relative flex min-w-0 flex-1 items-center justify-center" style={{ minHeight: heroSize * 1.1 }}>
        {/* Halo de color detrás de la balota. Degradado radial en vez de filter: blur,
            que dentro del panel con backdrop-blur se repintaba y titilaba. Quieto en reposo. */}
        <div
          className="pointer-events-none absolute rounded-full"
          style={{
            width: heroSize * 1.6,
            height: heroSize * 1.6,
            background: `radial-gradient(circle, ${color}a6 0%, ${color}4d 35%, transparent 68%)`,
          }}
        />
        {/* Durante el sorteo, un segundo halo late (solo transform: no repinta). */}
        <AnimatePresence>
          {shuffling && !reduceMotion && (
            <motion.div
              key="pulse"
              className="pointer-events-none absolute rounded-full"
              style={{
                width: heroSize * 1.6,
                height: heroSize * 1.6,
                background: `radial-gradient(circle, ${color}59 0%, transparent 60%)`,
                willChange: "transform",
              }}
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: [0.95, 1.03, 0.95], opacity: 0.6 }}
              exit={{ opacity: 0, transition: { duration: 0.2 } }}
              transition={{ scale: { duration: 1.4, repeat: Infinity, ease: "easeInOut" }, opacity: { duration: 0.2 } }}
            />
          )}
        </AnimatePresence>

        {/* Anillo de balotas girando mientras se sortea */}
        <AnimatePresence>
          {shuffling && !reduceMotion && (
            <motion.div
              key="ring"
              className="absolute"
              style={{ width: heroSize * 1.45, height: heroSize * 1.45 }}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 0.35, scale: 1, rotate: 360 }}
              exit={{ opacity: 0, scale: 1.05, transition: { duration: 0.3 } }}
              transition={{ rotate: { duration: 6, repeat: Infinity, ease: "linear" }, default: { duration: 0.3 } }}
            >
              {ringSample.map((b, i) => {
                const a = (i / 10) * Math.PI * 2;
                const r = heroSize * 0.68;
                const s = heroSize * 0.16;
                return (
                  <Ball
                    key={b._id}
                    ballot={b}
                    size={s}
                    style={{
                      position: "absolute",
                      left: `calc(50% + ${Math.cos(a) * r - s / 2}px)`,
                      top: `calc(50% + ${Math.sin(a) * r - s / 2}px)`,
                    }}
                  />
                );
              })}
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence mode="popLayout">
          {shuffling ? (
            // El contenedor solo se desvanece al salir, con su propia transición corta.
            // Si el temblor infinito estuviera en el mismo elemento, framer usaría esa
            // transición (repeat: Infinity) también para la salida: nunca terminaría y
            // quedaría una balota fantasma titilando detrás de la nueva.
            <motion.div
              key="shuffling"
              exit={{ opacity: 0, scale: 0.8, transition: { duration: 0.15 } }}
            >
              <motion.div
                animate={reduceMotion ? {} : { rotate: [-2, 2, -2], y: [0, -3, 0] }}
                transition={{ duration: 0.5, repeat: Infinity, ease: "easeInOut" }}
              >
                <Ball ballot={flicker} size={heroSize} />
              </motion.div>
            </motion.div>
          ) : (
            <motion.div
              key={`ball-${revealKey}`}
              className="relative"
              initial={revealKey ? { scale: 0.2, rotate: -220, opacity: 0 } : { opacity: 0 }}
              animate={{ scale: 1, rotate: 0, opacity: 1 }}
              exit={{ opacity: 0, scale: 0.6 }}
              transition={{ type: "spring", stiffness: 170, damping: 13 }}
            >
              {revealKey > 0 && !reduceMotion && <Burst color={color} size={heroSize} />}
              {waiting ? (
                <button
                  type="button"
                  onClick={onShowQr}
                  title="Mostrar el QR en grande"
                  aria-label="Mostrar el código QR en grande"
                  className="block overflow-hidden rounded-3xl shadow-2xl"
                >
                  <JoinQr url={joinUrl} size={heroSize} />
                </button>
              ) : (
                <Ball ballot={current} size={heroSize} placeholder="—" />
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      {brand.length > 0 && <LogoColumn logos={rightLogos} plate={logosPlate} heroSize={heroSize} />}
      </div>

      {/* Pantallas angostas: los logos van en fila */}
      {brand.length > 0 && (
        <div className="flex w-full items-center justify-center gap-4 xl:hidden">
          {brand.map((src, i) => (
            <div key={i} className="w-28 sm:w-36">
              <BrandLogo src={src} plate={logosPlate} maxHeight={64} />
            </div>
          ))}
        </div>
      )}

      {/* Texto completo cuando el valor es largo */}
      <div className="flex min-h-[2.5rem] items-center">
        <AnimatePresence mode="wait">
          {!shuffling && longText && (
            <motion.p
              key={current?._id}
              className="max-w-xl text-center text-3xl font-black text-white drop-shadow"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
            >
              {current.ballot_value}
            </motion.p>
          )}
        </AnimatePresence>
      </div>

      <button
        type="button"
        onClick={draw}
        disabled={finished || empty}
        aria-busy={shuffling}
        className={`group relative flex items-center gap-3 rounded-2xl bg-brand px-10 py-4 font-display text-lg font-extrabold uppercase text-ink-950 shadow-[0_8px_0_#b4640b,0_18px_30px_rgba(0,0,0,.4)] transition active:translate-y-1 hover:bg-brand-light active:shadow-[0_4px_0_#b4640b,0_10px_20px_rgba(0,0,0,.4)] disabled:cursor-not-allowed disabled:bg-ink-500 disabled:text-mist disabled:shadow-[0_8px_0_#272A38] ${shuffling ? "animate-pulse" : ""}`}
      >
        {empty ? "Sin balotas" : finished ? "Ya salieron todas" : shuffling ? "Sorteando…" : "Sacar balota"}
        {!finished && !empty && !shuffling && (
          <kbd className="rounded-md bg-black/10 px-2 py-0.5 text-xs font-bold normal-case tracking-normal">
            Espacio
          </kbd>
        )}
      </button>

      {/* Últimas balotas */}
      <div className="flex h-20 w-full items-center justify-center gap-3 overflow-hidden">
        {previous.length > 0 && (
          <span className="mr-1 text-xs font-semibold uppercase tracking-[0.2em] text-white/40">Anteriores</span>
        )}
        <AnimatePresence initial={false}>
          {previous.map((b, i) => (
            <motion.div
              key={b._id}
              layout
              initial={{ opacity: 0, scale: 0.4, x: -30 }}
              animate={{ opacity: 1, scale: 1, x: 0 }}
              exit={{ opacity: 0, scale: 0.4 }}
              transition={{ type: "spring", stiffness: 260, damping: 22 }}
            >
              {isLongText(b) ? (
                <span
                  className="block max-w-[11rem] truncate rounded-full px-4 py-2 font-bold text-white shadow-lg"
                  style={{ backgroundColor: ballColor(b), fontSize: i === 0 ? 17 : 15 }}
                  title={b.ballot_value}
                >
                  {b.ballot_value}
                </span>
              ) : (
                <Ball ballot={b} size={i === 0 ? 68 : 58} />
              )}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
};
