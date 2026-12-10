import { useMemo, useState } from "react";
import { Dialog } from "@material-tailwind/react";
import { XMarkIcon } from "@heroicons/react/24/outline";
import { AnimatePresence, motion } from "framer-motion";
import bingoServices from "../../../services/bingoService";
import { useLoading } from "../../../context/LoadingContext";

// Figura con la que se gana la partida actual, y diálogo para cambiarla.
export const SelectFigure = ({ figures, selectedFigure, setSelectedFigure, bingo, dimensions }) => {
  const [open, setOpen] = useState(false);
  const { showLoading, hideLoading } = useLoading();
  const current = figures.find((f) => f._id === selectedFigure);

  const grouped = useMemo(() => {
    const groups = {};
    figures
      .filter((f) => f.format === dimensions)
      .forEach((f) => {
        (groups[f.category || "Otras"] ||= []).push(f);
      });
    return groups;
  }, [figures, dimensions]);

  const choose = async (figureId) => {
    try {
      await bingoServices.updateBingo(bingo._id, { bingo_figure: figureId }, showLoading, hideLoading);
      setSelectedFigure(figureId);
      setOpen(false);
    } catch (error) {
      console.error(error);
    }
  };

  return (
    <div className="flex items-center gap-4">
      <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl bg-white p-2">
        <AnimatePresence mode="wait">
          {current ? (
            <motion.img
              key={current._id}
              src={current.image}
              alt={current.title}
              className="h-full w-full object-contain"
              initial={{ opacity: 0, scale: 0.7, rotate: -10 }}
              animate={{ opacity: 1, scale: 1, rotate: 0 }}
              exit={{ opacity: 0, scale: 0.7 }}
            />
          ) : (
            <span className="text-center text-xs font-semibold text-gray-400">Sin figura</span>
          )}
        </AnimatePresence>
      </div>
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-white/50">Se gana con</p>
        <p className="truncate text-2xl font-black text-white">{current?.title || "Elige una figura"}</p>
        {!current && <p className="text-sm text-amber-300">Sin figura nadie puede ganar.</p>}
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="mt-1 text-sm font-semibold text-indigo-300 hover:text-indigo-200"
        >
          Cambiar figura
        </button>
      </div>

      <Dialog open={open} handler={() => setOpen(false)} size="lg" className="max-h-[85vh] overflow-y-auto p-6">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-xl font-bold text-gray-900">Elige la figura para ganar</h3>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Cerrar"
            className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100"
          >
            <XMarkIcon className="h-5 w-5" />
          </button>
        </div>
        {Object.keys(grouped).length ? (
          Object.entries(grouped).map(([category, list]) => (
            <div key={category} className="mb-5">
              <p className="mb-2 text-sm font-semibold uppercase tracking-wide text-gray-500">{category}</p>
              <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6">
                {list.map((f) => (
                  <button
                    key={f._id}
                    type="button"
                    onClick={() => choose(f._id)}
                    className={`flex flex-col items-center gap-1.5 rounded-xl border-2 p-2 transition ${
                      f._id === selectedFigure
                        ? "border-indigo-600 bg-indigo-50"
                        : "border-gray-200 hover:border-gray-300"
                    }`}
                  >
                    <img src={f.image} alt="" className="h-16 w-16 object-contain" />
                    <span className="text-center text-xs font-semibold text-gray-700">{f.title}</span>
                  </button>
                ))}
              </div>
            </div>
          ))
        ) : (
          <p className="text-gray-600">No hay figuras para un cartón {dimensions}.</p>
        )}
      </Dialog>
    </div>
  );
};
