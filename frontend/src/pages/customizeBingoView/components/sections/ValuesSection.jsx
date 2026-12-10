import { useContext, useMemo, useState } from "react";
import {
  PlusIcon,
  PencilSquareIcon,
  TrashIcon,
  ExclamationTriangleIcon,
  CheckCircleIcon,
  MapPinIcon,
} from "@heroicons/react/24/solid";
import { NewBingoContext } from "../../context/NewBingoContext";
import { playableCells, typeLabel } from "../../editorUtils";
import Pagination from "../../../../components/Pagination";
import { SectionCard, SectionTitle } from "./SectionCard";
import ValueDialog from "./ValueDialog";

const PAGE_SIZE = 20;

const ValuePreview = ({ type, value }) =>
  type === "image" ? (
    <img src={value} alt="" className="h-10 w-10 rounded-md border border-gray-200 object-cover" />
  ) : (
    <span className="truncate font-semibold text-gray-900">{value || "—"}</span>
  );

// Paso 2: los valores del bingo (lo que va en los cartones y en las balotas).
const ValuesSection = () => {
  const { bingo, updateBingo } = useContext(NewBingoContext);
  const values = bingo.bingo_values || [];
  const needed = playableCells(bingo);

  const [from, setFrom] = useState("1");
  const [to, setTo] = useState("75");
  const [genMessage, setGenMessage] = useState("");
  const [page, setPage] = useState(0);
  const [dialog, setDialog] = useState({ open: false, index: null });

  const disabledPositions = useMemo(
    () => (bingo.positions_disabled || []).map((p) => p.position),
    [bingo.positions_disabled]
  );

  const generate = (e) => {
    e.preventDefault();
    const a = parseInt(from, 10);
    const b = parseInt(to, 10);
    if (!Number.isFinite(a) || !Number.isFinite(b) || b < a) {
      setGenMessage("Revisa el rango: el número final debe ser mayor o igual al inicial.");
      return;
    }
    if (b - a + 1 > 500) {
      setGenMessage("Máximo 500 números por vez.");
      return;
    }
    const existing = new Set(values.map((v) => String(v.carton_value)));
    const added = [];
    for (let n = a; n <= b; n++) {
      const value = String(n);
      if (existing.has(value)) continue;
      added.push({
        carton_value: value,
        carton_type: "default",
        ballot_value: value,
        ballot_type: "default",
        positions: [],
      });
    }
    const skipped = b - a + 1 - added.length;
    if (added.length) {
      updateBingo((prev) => ({ ...prev, bingo_values: [...prev.bingo_values, ...added] }));
    }
    setGenMessage(
      `Se agregaron ${added.length} números${skipped ? ` (${skipped} ya existían)` : ""}.`
    );
  };

  const saveValue = (value) => {
    updateBingo((prev) => {
      const list = [...prev.bingo_values];
      if (dialog.index === null) list.push(value);
      else list[dialog.index] = value;
      return { ...prev, bingo_values: list };
    });
    setDialog({ open: false, index: null });
  };

  const removeValue = (index) =>
    updateBingo((prev) => ({
      ...prev,
      bingo_values: prev.bingo_values.filter((_, i) => i !== index),
    }));

  const removeAll = () => {
    if (window.confirm(`¿Quitar los ${values.length} valores?`)) {
      updateBingo((prev) => ({ ...prev, bingo_values: [] }));
      setPage(0);
    }
  };

  const totalPages = Math.ceil(values.length / PAGE_SIZE);
  const currentPage = Math.min(page, Math.max(totalPages - 1, 0));
  const pageItems = values.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE);
  const enough = values.length >= needed;

  return (
    <div className="flex flex-col gap-5">
      <div
        className={`flex items-start gap-3 rounded-2xl border px-4 py-3 text-sm ${
          enough
            ? "border-green-200 bg-green-50 text-green-800"
            : "border-amber-200 bg-amber-50 text-amber-900"
        }`}
      >
        {enough ? (
          <CheckCircleIcon className="mt-0.5 h-5 w-5 shrink-0" />
        ) : (
          <ExclamationTriangleIcon className="mt-0.5 h-5 w-5 shrink-0" />
        )}
        <p>
          Tienes <strong>{values.length}</strong> {values.length === 1 ? "valor" : "valores"}. Cada
          cartón tiene <strong>{needed}</strong> casillas con valor
          {enough
            ? values.length > needed
              ? ", así que los cartones saldrán distintos entre sí."
              : "; con exactamente esa cantidad todos los cartones tendrán los mismos valores. Agrega más para que varíen."
            : `: agrega al menos ${needed - values.length} más para que no queden casillas vacías.`}
        </p>
      </div>

      <SectionCard>
        <SectionTitle
          title="Agregar números"
          hint="La forma rápida para un bingo clásico: crea un valor por cada número del rango."
        />
        <form onSubmit={generate} className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
            Desde
            <input
              type="number"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="w-28 rounded-xl border border-gray-300 px-3 py-2.5 focus:border-indigo-600 focus:ring-indigo-600"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
            Hasta
            <input
              type="number"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="w-28 rounded-xl border border-gray-300 px-3 py-2.5 focus:border-indigo-600 focus:ring-indigo-600"
            />
          </label>
          <button
            type="submit"
            className="rounded-xl bg-gray-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-gray-800"
          >
            Agregar números
          </button>
        </form>
        {genMessage && <p className="mt-2 text-sm text-gray-600">{genMessage}</p>}
      </SectionCard>

      <SectionCard>
        <SectionTitle
          title={`Valores (${values.length})`}
          hint="Cada valor es una casilla posible del cartón y una balota del sorteo. Pueden ser números, palabras o imágenes."
          action={
            <div className="flex flex-wrap gap-2">
              {values.length > 0 && (
                <button
                  type="button"
                  onClick={removeAll}
                  className="rounded-xl px-3 py-2 text-sm font-semibold text-red-600 hover:bg-red-50"
                >
                  Quitar todos
                </button>
              )}
              <button
                type="button"
                onClick={() => setDialog({ open: true, index: null })}
                className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
              >
                <PlusIcon className="h-4 w-4" /> Valor personalizado
              </button>
            </div>
          }
        />

        {values.length === 0 ? (
          <div className="rounded-xl border-2 border-dashed border-gray-200 px-6 py-10 text-center text-sm text-gray-500">
            Aún no hay valores. Agrega un rango de números o crea valores personalizados.
          </div>
        ) : (
          <>
            <div className="hidden grid-cols-[3rem_1fr_1fr_auto] gap-3 border-b border-gray-100 px-3 pb-2 text-xs font-semibold uppercase tracking-wide text-gray-500 sm:grid">
              <span>#</span>
              <span>En el cartón</span>
              <span>En la balota</span>
              <span className="w-20" />
            </div>
            <ul className="divide-y divide-gray-100">
              {pageItems.map((item, i) => {
                const index = currentPage * PAGE_SIZE + i;
                return (
                  <li
                    key={item._id || `new-${index}`}
                    className="grid grid-cols-[2rem_1fr_auto] items-center gap-3 px-3 py-2.5 sm:grid-cols-[3rem_1fr_1fr_auto]"
                  >
                    <span className="text-xs text-gray-400">{index + 1}</span>
                    <div className="flex min-w-0 items-center gap-2">
                      <ValuePreview type={item.carton_type} value={item.carton_value} />
                      <span className="hidden rounded-full bg-gray-100 px-2 py-0.5 text-[11px] text-gray-500 md:inline">
                        {typeLabel(item.carton_type)}
                      </span>
                      {item.positions?.length > 0 && (
                        <span
                          title={`Casillas fijas: ${item.positions.map((p) => p + 1).join(", ")}`}
                          className="flex items-center gap-0.5 rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] text-indigo-700"
                        >
                          <MapPinIcon className="h-3 w-3" /> {item.positions.length}
                        </span>
                      )}
                    </div>
                    <div className="hidden min-w-0 items-center gap-2 sm:flex">
                      {item.ballot_type === item.carton_type && item.ballot_value === item.carton_value ? (
                        <span className="text-sm text-gray-400">Igual</span>
                      ) : (
                        <ValuePreview type={item.ballot_type} value={item.ballot_value} />
                      )}
                    </div>
                    <div className="flex w-20 justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => setDialog({ open: true, index })}
                        className="rounded-lg p-2 text-gray-600 hover:bg-gray-100"
                        aria-label="Editar valor"
                      >
                        <PencilSquareIcon className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeValue(index)}
                        className="rounded-lg p-2 text-red-500 hover:bg-red-50"
                        aria-label="Quitar valor"
                      >
                        <TrashIcon className="h-4 w-4" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
            {totalPages > 1 && (
              <Pagination currentPage={currentPage} totalPages={totalPages} onPageChange={setPage} />
            )}
          </>
        )}
      </SectionCard>

      <ValueDialog
        open={dialog.open}
        onClose={() => setDialog({ open: false, index: null })}
        initial={dialog.index === null ? null : values[dialog.index]}
        onSave={saveValue}
        dimensions={bingo.dimensions}
        disabledPositions={disabledPositions}
        existingValues={values}
      />
    </div>
  );
};

export default ValuesSection;
