import { useCallback, useEffect, useMemo, useRef, useState } from "react";

// Sonidos del anfitrión. Los del sorteo se generan con Web Audio: no hay archivos que
// descargar y cada golpe suena justo con su cambio de balota. El de victoria es el
// mismo audio que oyen los jugadores.
const WINNER_AUDIO = "/audios/winner.mp3";

const MUTED_KEY = "drawSoundsMuted";

const readMuted = () => {
  try {
    return localStorage.getItem(MUTED_KEY) === "1";
  } catch {
    return false;
  }
};

const tone = (ctx, out, { type = "sine", from, to = from, at, length, volume }) => {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, at);
  osc.frequency.exponentialRampToValueAtTime(to, at + length);
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(volume, at + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  osc.connect(gain).connect(out);
  osc.start(at);
  osc.stop(at + length + 0.02);
};

// Balotas chocando, de fondo y suave. progress (0 a 1): el golpe se hace más grave y marcado al frenar.
export const playTick = (ctx, out, at, progress) => {
  const pitch = (1150 - 500 * progress) * (0.92 + Math.random() * 0.16);
  tone(ctx, out, { type: "triangle", from: pitch, to: pitch * 0.45, at, length: 0.06, volume: 0.07 + 0.06 * progress });
  tone(ctx, out, { from: 210, to: 90, at, length: 0.05, volume: 0.04 });
};

// Balota revelada: golpe grave y campanas ascendentes (do mayor).
export const playReveal = (ctx, out, at) => {
  tone(ctx, out, { from: 170, to: 50, at, length: 0.3, volume: 0.45 });
  [523.25, 659.25, 783.99, 1046.5].forEach((note, i) => {
    const start = at + 0.04 + i * 0.07;
    const length = i === 3 ? 1.1 : 0.6;
    tone(ctx, out, { from: note, at: start, length, volume: 0.22 });
    tone(ctx, out, { from: note * 2, at: start, length: length * 0.5, volume: 0.06 });
  });
};

export const useDrawSounds = () => {
  const [muted, setMuted] = useState(readMuted);
  const ctxRef = useRef(null);
  const winnerRef = useRef(null);

  // Se crea al sacar la primera balota: el navegador exige un clic o tecla antes de sonar.
  const play = useCallback(
    (sound, ...args) => {
      if (muted) return;
      try {
        const ctx = (ctxRef.current ||= new (window.AudioContext || window.webkitAudioContext)());
        if (ctx.state === "suspended") ctx.resume().catch(() => {});
        sound(ctx, ctx.destination, ctx.currentTime, ...args);
      } catch (error) {
        // Sin audio el sorteo sigue igual.
        console.warn("No se pudo reproducir el sonido del sorteo:", error);
      }
    },
    [muted]
  );

  const playWinner = useCallback(() => {
    if (muted) return;
    const audio = (winnerRef.current ||= new Audio(WINNER_AUDIO));
    audio.currentTime = 0;
    // El navegador puede bloquearlo si el anfitrión aún no ha tocado la página.
    audio.play().catch(() => {});
  }, [muted]);

  // Silenciar corta también la victoria que esté sonando.
  useEffect(() => {
    if (muted) winnerRef.current?.pause();
  }, [muted]);

  useEffect(
    () => () => {
      winnerRef.current?.pause();
      ctxRef.current?.close().catch(() => {});
      ctxRef.current = null;
    },
    []
  );

  const toggle = useCallback(() => {
    setMuted((prev) => {
      try {
        localStorage.setItem(MUTED_KEY, prev ? "0" : "1");
      } catch {
        // Sin almacenamiento, la preferencia dura hasta recargar.
      }
      return !prev;
    });
  }, []);

  return useMemo(
    () => ({
      muted,
      toggle,
      tick: (progress) => play(playTick, progress),
      reveal: () => play(playReveal),
      winner: playWinner,
    }),
    [muted, toggle, play, playWinner]
  );
};
