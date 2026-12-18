import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { MagnifyingGlassIcon, XMarkIcon } from "@heroicons/react/24/outline";
import { syncCard } from "../../../utils/cardValues";
import { PlayerBingoCard } from "../../playerBingoView/components/PlayerBingoCard";
import { useFitWidth } from "../../playerBingoView/components/useCardLayout";
import bingoCardboardService from "../../../services/bingoCardboardService";

const noLoading = () => {};

// Capa a pantalla completa de la balotera: X siempre visible, se cierra con Escape
// o tocando fuera. El contenido ocupa el alto que queda bajo el encabezado.
const Overlay = ({ label, eyebrow, title, onClose, children }) => {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={label}
      className="fixed inset-0 z-[60] flex items-center justify-center bg-ink-950/85 p-3 backdrop-blur-sm sm:p-6"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      onClick={onClose}
    >
      <motion.div
        className="flex h-full max-h-full w-full max-w-xl flex-col"
        initial={{ scale: 0.92, y: 20 }}
        animate={{ scale: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 260, damping: 22 }}
      >
        <div className="flex shrink-0 items-center gap-3 pb-3" onClick={(e) => e.stopPropagation()}>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/50">{eyebrow}</p>
            {title}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            title="Cerrar (Esc)"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/10 text-white ring-1 ring-white/15 hover:bg-white/20"
          >
            <XMarkIcon className="h-6 w-6" />
          </button>
        </div>
        {children}
      </motion.div>
    </motion.div>
  );
};

// Cartón ajustado al espacio disponible (como en la vista del jugador), con las casillas
// cuyas balotas ya salieron marcadas y la figura resaltada, para comprobar un canto.
const CardViewer = ({ bingoId, cardboardCode, values, drawnIds, figureIndexes, appearance }) => {
  const [cells, setCells] = useState(null);
  const [status, setStatus] = useState("loading"); // loading | ready | missing
  const areaRef = useRef(null);
  const cardRef = useRef(null);
  const width = useFitWidth(areaRef, cardRef, { ready: status === "ready", max: 560 });

  useEffect(() => {
    let stale = false;
    setStatus("loading");
    bingoCardboardService
      .findCardboardsByFields({ bingoId, cardboard_code: cardboardCode }, noLoading, noLoading)
      .then((res) => {
        if (stale) return;
        const found = res?.data?.[0]?.game_card_values;
        setCells(found || null);
        setStatus(found ? "ready" : "missing");
      })
      .catch((error) => {
        console.error("Error al obtener el cartón:", error);
        if (!stale) setStatus("missing");
      });
    return () => {
      stale = true;
    };
  }, [bingoId, cardboardCode]);

  const card = useMemo(() => {
    if (!cells) return null;
    const drawn = new Set((drawnIds || []).map(String));
    return syncCard(cells, values || []).map((c) => ({ ...c, isMarked: drawn.has(String(c._id)) }));
  }, [cells, values, drawnIds]);
  const side = card ? Math.round(Math.sqrt(card.length)) : 5;

  return (
    <>
      <div ref={areaRef} className="flex min-h-0 flex-1 items-center justify-center overflow-hidden">
        {status === "loading" && <p className="text-white/60">Cargando cartón…</p>}
        {status === "missing" && (
          <p className="text-center text-white/70" onClick={(e) => e.stopPropagation()}>
            No hay un cartón con el código <span className="font-mono font-bold text-white">{cardboardCode}</span> en
            esta sala.
          </p>
        )}
        {status === "ready" && (
          <div ref={cardRef} style={{ width: width ?? "100%" }} onClick={(e) => e.stopPropagation()}>
            <PlayerBingoCard
              bingoCard={card}
              rows={side}
              cols={side}
              bingoAppearance={appearance || {}}
              onMarkSquare={() => {}}
              cardboardCode={cardboardCode}
              highlight={figureIndexes?.length ? figureIndexes : undefined}
              fluid
            />
          </div>
        )}
      </div>
      {status === "ready" && (
        <p className="shrink-0 pt-3 text-center text-xs text-white/50">
          Marcadas: casillas cuyas balotas ya salieron{figureIndexes?.length ? " · resaltada: la figura" : ""}.
        </p>
      )}
    </>
  );
};

// "Ver cartón" desde la lista de cantos o la celebración.
export const BingoCardDialog = ({ cardboardCode, onClose, ...viewer }) => (
  <Overlay
    label={`Cartón ${cardboardCode}`}
    eyebrow="Cartón"
    title={<p className="truncate font-mono text-xl font-bold text-brand">{cardboardCode}</p>}
    onClose={onClose}
  >
    <CardViewer cardboardCode={cardboardCode} {...viewer} />
  </Overlay>
);

// Buscador de cartones de la barra del anfitrión.
export const BingoCardSearchDialog = ({ onClose, ...viewer }) => {
  const [input, setInput] = useState("");
  const [code, setCode] = useState(null);

  const search = (e) => {
    e.preventDefault();
    const next = input.trim().toUpperCase();
    if (next) setCode(next);
  };

  return (
    <Overlay label="Buscar un cartón" eyebrow="Buscar un cartón" title={null} onClose={onClose}>
      <form onSubmit={search} onClick={(e) => e.stopPropagation()} className="flex shrink-0 gap-2 pb-4">
        <input
          autoFocus
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Código del cartón"
          aria-label="Código del cartón"
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          className="min-w-0 flex-1 rounded-xl bg-white/10 px-4 py-3 font-mono text-lg uppercase tracking-[0.15em] text-white ring-1 ring-white/15 placeholder:font-sans placeholder:normal-case placeholder:tracking-normal placeholder:text-white/40 focus:outline-none focus:ring-2 focus:ring-brand"
        />
        <button type="submit" disabled={!input.trim()} className="k-btn shrink-0 gap-1.5 px-4 py-3 disabled:opacity-50">
          <MagnifyingGlassIcon className="h-4 w-4" />
          Buscar
        </button>
      </form>
      {code ? (
        <CardViewer key={code} cardboardCode={code} {...viewer} />
      ) : (
        <p className="flex-1 pt-6 text-center text-sm text-white/50">
          Escribe el código que aparece en el cartón del jugador.
        </p>
      )}
    </Overlay>
  );
};
