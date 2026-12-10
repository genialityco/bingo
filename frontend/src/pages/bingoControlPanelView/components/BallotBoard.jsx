import { useEffect, useMemo, useRef, useState } from "react";
import { ballColor, fitText } from "../../../components/Bingo/ballUtils";

const GAP = 6;
const MAX_TILE = 76;

const isShort = (b) => b.ballot_type !== "image" && String(b.ballot_value).length <= 4;

// Mide el contenedor y elige las columnas que dan las fichas más grandes posibles.
const useBestGrid = (count) => {
  const ref = useRef(null);
  const [box, setBox] = useState({ w: 0, h: 0 });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setBox({ w: width, h: height });
    });
    ro.observe(el);
    return () => ro.disconnect();
    // El contenedor aparece cuando hay valores: medir desde ese momento.
  }, [count > 0]); // eslint-disable-line react-hooks/exhaustive-deps

  const layout = useMemo(() => {
    if (!box.w || !count) return { cols: 10, size: 32 };
    let best = { cols: 1, size: 0 };
    for (let cols = 1; cols <= count; cols++) {
      const rows = Math.ceil(count / cols);
      const byW = (box.w - (cols - 1) * GAP) / cols;
      // Sin alto disponible (móvil, la página hace scroll) solo cuenta el ancho.
      const byH = box.h > 80 ? (box.h - (rows - 1) * GAP) / rows : byW;
      const size = Math.min(byW, byH, MAX_TILE);
      if (size > best.size + 0.5) best = { cols, size };
    }
    return { cols: best.cols, size: Math.floor(best.size) };
  }, [box, count]);

  return [ref, layout];
};

// Aro dorado: la última balota brilla y las dos anteriores dejan una estela.
const trailStyle = (rank, color) => {
  if (rank === 0) return { boxShadow: `0 0 0 3px #fde68a, 0 0 22px 4px ${color}` };
  if (rank === 1) return { boxShadow: "0 0 0 2px rgba(253,230,138,.55)" };
  if (rank === 2) return { boxShadow: "0 0 0 2px rgba(253,230,138,.25)" };
  return undefined;
};

const Shine = () => (
  <span className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
    <span className="absolute inset-y-0 left-0 w-1/2 animate-shine bg-gradient-to-r from-transparent via-white/70 to-transparent" />
  </span>
);

// Tablero con todas las balotas: las que salieron se encienden con su color.
// Números y textos cortos o imágenes -> cuadrícula que llena el panel.
// Textos largos -> fichas con el texto completo.
export const BallotBoard = ({ values, drawnIds }) => {
  // Posición desde el final del historial: 0 = última balota, 1 = penúltima…
  const rankById = useMemo(() => {
    const m = new Map();
    drawnIds.forEach((id, i) => m.set(id, drawnIds.length - 1 - i));
    return m;
  }, [drawnIds]);

  const { ordered, grid } = useMemo(() => {
    const all = values || [];
    const gridMode = all.length > 0 && all.every((b) => isShort(b) || b.ballot_type === "image");
    const numeric = all.length > 0 && all.every((b) => b.ballot_type !== "image" && !Number.isNaN(Number(b.ballot_value)));
    return {
      ordered: numeric ? [...all].sort((a, b) => Number(a.ballot_value) - Number(b.ballot_value)) : all,
      grid: gridMode,
    };
  }, [values]);

  const [ref, { cols, size }] = useBestGrid(grid ? ordered.length : 0);

  // Un solo tamaño de letra para todo el tablero (el del valor más ancho),
  // para que "B9" y "B10" no se vean de tamaños distintos.
  const boardFont = useMemo(() => {
    if (!grid) return 0;
    return Math.min(
      ...ordered.filter((b) => b.ballot_type !== "image").map((b) => fitText(b.ballot_value, size, 0.46).fontSize),
      size * 0.46
    );
  }, [grid, ordered, size]);

  if (!ordered.length) {
    return <p className="text-sm text-white/50">Este bingo aún no tiene valores.</p>;
  }

  if (grid) {
    return (
      <div ref={ref} className="h-full w-full">
        <div
          className="grid justify-center"
          style={{ gridTemplateColumns: `repeat(${cols}, ${size}px)`, gap: GAP }}
        >
          {ordered.map((b) => {
            const rank = rankById.get(b._id);
            const on = rank !== undefined;
            const color = ballColor(b);
            const isImage = b.ballot_type === "image";
            const { lines } = fitText(b.ballot_value, size, 0.46);
            return (
              <div
                key={b._id}
                title={isImage ? undefined : b.ballot_value}
                className="relative flex items-center justify-center overflow-hidden rounded-full font-black tabular-nums transition-colors duration-500"
                style={{
                  width: size,
                  height: size,
                  fontSize: boardFont,
                  backgroundColor: on ? color : "rgba(255,255,255,0.07)",
                  color: on ? "#ffffff" : "rgba(255,255,255,0.55)",
                  textShadow: on ? "0 1px 2px rgba(0,0,0,.35)" : "none",
                  ...trailStyle(rank, color),
                }}
              >
                {isImage ? (
                  <img
                    src={b.ballot_value}
                    alt=""
                    className={`h-full w-full object-cover transition duration-500 ${on ? "" : "opacity-30 grayscale"}`}
                    style={on ? { boxShadow: `inset 0 0 0 3px ${color}` } : undefined}
                  />
                ) : (
                  <span className="whitespace-nowrap text-center leading-none">
                    {lines.map((line, i) => (
                      <span key={i} className="block">
                        {line}
                      </span>
                    ))}
                  </span>
                )}
                {rank === 0 && <Shine />}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap gap-2">
      {ordered.map((b) => {
        const rank = rankById.get(b._id);
        const on = rank !== undefined;
        const color = ballColor(b);
        const isImage = b.ballot_type === "image";
        return (
          <div
            key={b._id}
            title={isImage ? undefined : b.ballot_value}
            className={`relative flex max-w-[14rem] items-center gap-2 overflow-hidden rounded-full py-1 pl-1 ${isImage ? "pr-1" : "pr-3"} text-sm font-bold transition-colors duration-500`}
            style={{
              backgroundColor: on ? color : "rgba(255,255,255,0.07)",
              color: on ? "#ffffff" : "rgba(255,255,255,0.6)",
              ...trailStyle(rank, color),
            }}
          >
            {isImage ? (
              <img
                src={b.ballot_value}
                alt=""
                className={`h-8 w-8 shrink-0 rounded-full object-cover ${on ? "ring-2 ring-white/80" : "opacity-30 grayscale"}`}
              />
            ) : (
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: on ? "#fff" : color }} />
            )}
            {!isImage && <span className="truncate">{b.ballot_value}</span>}
            {rank === 0 && <Shine />}
          </div>
        );
      })}
    </div>
  );
};
