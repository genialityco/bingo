import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { XMarkIcon } from "@heroicons/react/24/outline";
import { syncCard } from "../../../utils/cardValues";
import { PlayerBingoCard } from "../../playerBingoView/components/PlayerBingoCard";
import { useFitWidth } from "../../playerBingoView/components/useCardLayout";
import bingoCardboardService from "../../../services/bingoCardboardService";

const noLoading = () => {};

// Cartón de un jugador visto desde la pantalla del anfitrión. Siempre cabe completo
// en la pantalla (como en la vista del jugador) y se cierra con la X, Escape o
// tocando fuera. Las casillas cuyas balotas ya salieron se ven marcadas y la figura,
// resaltada, para comprobar un canto de un vistazo.
export const BingoCardDialog = ({ bingoId, cardboardCode, values, drawnIds, figureIndexes, appearance, onClose }) => {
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

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const card = useMemo(() => {
    if (!cells) return null;
    const drawn = new Set((drawnIds || []).map(String));
    return syncCard(cells, values || []).map((c) => ({ ...c, isMarked: drawn.has(String(c._id)) }));
  }, [cells, values, drawnIds]);
  const side = card ? Math.round(Math.sqrt(card.length)) : 5;

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={`Cartón ${cardboardCode}`}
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
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/50">Cartón</p>
            <p className="truncate font-mono text-xl font-bold text-brand">{cardboardCode}</p>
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

        <div ref={areaRef} className="flex min-h-0 flex-1 items-center justify-center overflow-hidden">
          {status === "loading" && <p className="text-white/60">Cargando cartón…</p>}
          {status === "missing" && <p className="text-white/60">No encontramos este cartón en la sala.</p>}
          {status === "ready" && (
            <div
              ref={cardRef}
              style={{ width: width ?? "100%" }}
              onClick={(e) => e.stopPropagation()}
            >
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
      </motion.div>
    </motion.div>
  );
};
