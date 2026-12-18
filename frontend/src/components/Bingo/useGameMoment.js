import { useCallback, useEffect, useRef, useState } from "react";

// Momentos de la partida que se celebran con letrero y rebote (anfitrión y jugador).
export const MOMENT = { ENTER: "enter", START: "start", RESTART: "restart" };

const MOMENT_MS = { [MOMENT.ENTER]: 1700, [MOMENT.START]: 1700, [MOMENT.RESTART]: 1900 };

// moment: { id, kind, title?, eyebrow? } mientras se muestra el letrero; null después.
// El id cambia en cada disparo, para repetir la animación aunque sea el mismo tipo.
export const useGameMoment = () => {
  const [moment, setMoment] = useState(null);
  const timer = useRef(null);

  const trigger = useCallback((kind, extra = {}) => {
    clearTimeout(timer.current);
    setMoment({ id: `${kind}-${Date.now()}`, kind, ...extra });
    timer.current = setTimeout(() => setMoment(null), MOMENT_MS[kind] || 1800);
  }, []);

  useEffect(() => () => clearTimeout(timer.current), []);

  return { moment, trigger };
};
