import { useCallback, useRef } from "react";

// Sonidos del juego (public/audios). Antes se disparaban comparando textos de
// estado; el de reinicio nunca sonaba porque el texto no coincidía.
const SOUNDS = {
  start: "/audios/startGame.mp3",
  restart: "/audios/restartBingo.mp3",
  validating: "/audios/validatingBingo.mp3",
  noWin: "/audios/noWinBingo.mp3",
  winner: "/audios/winner.mp3",
};

export const useGameSounds = () => {
  const cache = useRef({});
  return useCallback((name) => {
    const src = SOUNDS[name];
    if (!src) return;
    const audio = (cache.current[name] ||= new Audio(src));
    audio.currentTime = 0;
    // El navegador puede bloquear el audio hasta que el jugador toque la página.
    audio.play().catch(() => {});
  }, []);
};
