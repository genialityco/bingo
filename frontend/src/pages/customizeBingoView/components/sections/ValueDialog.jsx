import { useEffect, useState } from "react";
import { Dialog } from "@material-tailwind/react";
import { XMarkIcon, PhotoIcon } from "@heroicons/react/24/solid";
import { VALUE_TYPES, GRID_COLS, sideOf, readImageFile } from "../../editorUtils";
import { Segmented } from "./SectionCard";

const URL_LIKE = /(https?:\/\/|www\.)/i;

// Balotas del bingo clásico: "B7", "O-70"… (son de tipo número en el catálogo).
const LETTERED_BALLOT = /^[BINGO]\s*-?\s*\d+$/i;

const validate = (type, value, isBallot = false) => {
  if (!value || !String(value).trim()) {
    return type === "image" ? "Sube una imagen o pega su URL." : "Escribe un valor.";
  }
  const text = String(value).trim();
  if (type === "default" && !/^\d+$/.test(text) && !(isBallot && LETTERED_BALLOT.test(text))) {
    return "Usa solo números (o cambia el tipo a Texto).";
  }
  if (type === "text" && URL_LIKE.test(value)) {
    return "Para mostrar una imagen, cambia el tipo a Imagen.";
  }
  return "";
};

// Editor de un lado del valor (cartón o balota): tipo + contenido.
const ValueInput = ({ type, value, onType, onValue, error }) => {
  const isUrl = type === "image" && value && !value.startsWith("data:");

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    if (file) onValue(await readImageFile(file));
  };

  return (
    <div className="flex flex-col gap-3">
      <Segmented
        options={VALUE_TYPES}
        value={type}
        size="sm"
        onChange={(t) => {
          onType(t);
          onValue("");
        }}
      />
      {type === "image" ? (
        <div className="flex items-center gap-3">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-gray-200 bg-gray-50">
            {value ? (
              <img src={value} alt="" className="h-full w-full object-cover" />
            ) : (
              <PhotoIcon className="h-7 w-7 text-gray-300" />
            )}
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <label className="cursor-pointer self-start rounded-lg border border-gray-300 px-3 py-1.5 text-sm font-semibold text-gray-700 hover:bg-gray-50">
              Subir imagen
              <input type="file" accept="image/*" className="hidden" onChange={onFile} />
            </label>
            <input
              type="url"
              placeholder="o pega la URL de una imagen"
              value={isUrl ? value : ""}
              onChange={(e) => onValue(e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm focus:border-indigo-600 focus:ring-indigo-600"
            />
          </div>
        </div>
      ) : (
        <input
          type="text"
          inputMode={type === "default" ? "numeric" : "text"}
          placeholder={type === "default" ? "Ej.: 25" : "Ej.: Café"}
          value={value}
          onChange={(e) => onValue(e.target.value)}
          className="w-full rounded-xl border border-gray-300 px-4 py-2.5 focus:border-indigo-600 focus:ring-indigo-600"
        />
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
};

// Crear o editar un valor del bingo: lo que aparece en el cartón, lo que dice
// la balota al sortearse y (opcional) en qué casillas puede caer.
const ValueDialog = ({ open, onClose, initial, onSave, dimensions, disabledPositions, existingValues }) => {
  const [carton, setCarton] = useState({ type: "default", value: "" });
  const [ballot, setBallot] = useState({ type: "default", value: "" });
  const [sameBallot, setSameBallot] = useState(true);
  const [positions, setPositions] = useState([]);
  const [showPositions, setShowPositions] = useState(false);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (!open) return;
    const c = { type: initial?.carton_type || "default", value: initial?.carton_value || "" };
    const b = { type: initial?.ballot_type || c.type, value: initial?.ballot_value || "" };
    setCarton(c);
    setBallot(b);
    setSameBallot(!initial || (b.type === c.type && b.value === c.value));
    setPositions(initial?.positions || []);
    setShowPositions((initial?.positions || []).length > 0);
    setErrors({});
  }, [open, initial]);

  const side = sideOf(dimensions);

  const togglePosition = (i) =>
    setPositions((prev) => (prev.includes(i) ? prev.filter((p) => p !== i) : [...prev, i]));

  const save = () => {
    const finalBallot = sameBallot ? carton : ballot;
    const next = {
      carton: validate(carton.type, carton.value),
      ballot: sameBallot ? "" : validate(ballot.type, ballot.value, true),
    };
    if (
      !next.carton &&
      existingValues.some((v) => v !== initial && String(v.carton_value).trim() === String(carton.value).trim())
    ) {
      next.carton = "Ya hay otra balota igual en el cartón.";
    }
    setErrors(next);
    if (next.carton || next.ballot) return;

    onSave({
      ...(initial || {}),
      carton_type: carton.type,
      carton_value: String(carton.value).trim(),
      ballot_type: finalBallot.type,
      ballot_value: String(finalBallot.value).trim(),
      positions: [...positions].sort((a, b) => a - b),
    });
  };

  return (
    <Dialog open={open} handler={onClose} size="sm" className="max-h-[90vh] overflow-y-auto">
      <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
        <h3 className="text-lg font-semibold text-gray-900">
          {initial ? "Editar balota" : "Nueva balota"}
        </h3>
        <button type="button" onClick={onClose} className="rounded-lg p-1 text-gray-500 hover:bg-gray-100" aria-label="Cerrar">
          <XMarkIcon className="h-5 w-5" />
        </button>
      </div>

      <div className="flex flex-col gap-6 px-6 py-5 text-gray-700">
        <div>
          <p className="mb-2 text-sm font-semibold text-gray-900">En el cartón</p>
          <ValueInput
            type={carton.type}
            value={carton.value}
            onType={(type) => setCarton((c) => ({ ...c, type }))}
            onValue={(value) => setCarton((c) => ({ ...c, value }))}
            error={errors.carton}
          />
        </div>

        <div>
          <p className="mb-2 text-sm font-semibold text-gray-900">En la balota</p>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={sameBallot}
              onChange={(e) => setSameBallot(e.target.checked)}
              className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-600"
            />
            Igual que en el cartón
          </label>
          {!sameBallot && (
            <div className="mt-3">
              <p className="mb-2 text-xs text-gray-500">
                Útil para trivias: la balota muestra una pista y el cartón la respuesta.
              </p>
              <ValueInput
                type={ballot.type}
                value={ballot.value}
                onType={(type) => setBallot((b) => ({ ...b, type }))}
                onValue={(value) => setBallot((b) => ({ ...b, value }))}
                error={errors.ballot}
              />
            </div>
          )}
        </div>

        <div>
          <button
            type="button"
            onClick={() => setShowPositions((s) => !s)}
            className="text-sm font-semibold text-indigo-600 hover:text-indigo-500"
          >
            {showPositions ? "Ocultar casillas fijas" : "Fijar casillas (opcional)"}
          </button>
          {showPositions && (
            <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className={`grid ${GRID_COLS[side]} w-40 shrink-0 gap-1 rounded-lg bg-gray-900 p-2`}>
                {Array.from({ length: side * side }, (_, i) => {
                  const free = disabledPositions.includes(i);
                  const on = positions.includes(i);
                  return (
                    <button
                      key={i}
                      type="button"
                      disabled={free}
                      onClick={() => togglePosition(i)}
                      aria-pressed={on}
                      className={`aspect-square rounded ${
                        free ? "cursor-not-allowed bg-amber-400/60" : on ? "bg-indigo-500" : "bg-white hover:bg-indigo-100"
                      }`}
                    />
                  );
                })}
              </div>
              <p className="text-xs text-gray-500">
                Si marcas casillas, esta balota aparecerá en todos los cartones, en una de las
                casillas marcadas. Sin marcar, se reparte al azar entre los cartones. Las
                amarillas son celdas libres.
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="flex justify-end gap-2 border-t border-gray-100 px-6 py-4">
        <button type="button" onClick={onClose} className="rounded-xl px-4 py-2.5 text-sm font-semibold text-gray-600 hover:bg-gray-100">
          Cancelar
        </button>
        <button type="button" onClick={save} className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500">
          {initial ? "Guardar balota" : "Agregar balota"}
        </button>
      </div>
    </Dialog>
  );
};

export default ValueDialog;
