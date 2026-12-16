import { useContext, useMemo, useState } from "react";
import {
  PlusIcon,
  PencilSquareIcon,
  TrashIcon,
  ExclamationTriangleIcon,
  CheckCircleIcon,
  MapPinIcon,
  HashtagIcon,
  LanguageIcon,
  PhotoIcon,
} from "@heroicons/react/24/solid";
import { NewBingoContext } from "../../context/NewBingoContext";
import {
  BALLOT_KINDS,
  DEFAULT_BALLOTS,
  buildBallots,
  isStandardBallot,
  playableCells,
  sideOf,
  typeLabel,
} from "../../editorUtils";
import Pagination from "../../../../components/Pagination";
import { SectionCard, SectionTitle, Segmented } from "./SectionCard";
import ValueDialog from "./ValueDialog";

const PAGE_SIZE = 20;
const MAX_BALLOTS = 500;

// Qué se puede hacer en la edición avanzada.
const ADVANCED_OPTIONS = [
  { icon: HashtagIcon, title: "Números", text: "Cambia un número o agrega los que quieras." },
  { icon: LanguageIcon, title: "Texto", text: "Palabras o frases cortas: nombres, productos, lugares…" },
  { icon: PhotoIcon, title: "Imágenes", text: "Sube una foto o un logo, o pega su enlace." },
];

const ValuePreview = ({ type, value }) =>
  type === "image" ? (
    <img src={value} alt="" className="h-10 w-10 rounded-md border border-gray-200 object-cover" />
  ) : (
    <span className="truncate font-semibold text-gray-900">{value || "—"}</span>
  );

// Paso 2: las balotas (valores) del bingo (lo que va en los cartones y en las balotas).
const ValuesSection = () => {
  const { bingo, updateBingo } = useContext(NewBingoContext);
  const values = bingo.bingo_values || [];
  const needed = playableCells(bingo);

  const side = sideOf(bingo.dimensions);
  const [kind, setKind] = useState("bingo");
  const [amount, setAmount] = useState(String(DEFAULT_BALLOTS[side]));
  const [genMessage, setGenMessage] = useState("");
  const [page, setPage] = useState(0);
  const [dialog, setDialog] = useState({ open: false, index: null });

  const disabledPositions = useMemo(
    () => (bingo.positions_disabled || []).map((p) => p.position),
    [bingo.positions_disabled]
  );

  const generate = (e) => {
    e.preventDefault();
    addBallots(kind, Number(amount));
  };

  // Un clic para quien empieza: las balotas recomendadas para el tamaño del cartón.
  const addRecommended = () => {
    setKind("bingo");
    setAmount(String(DEFAULT_BALLOTS[side]));
    addBallots("bingo", DEFAULT_BALLOTS[side]);
  };

  function addBallots(kind, total) {
    const min = kind === "bingo" ? side * side : 1;
    if (!Number.isInteger(total) || total < min || total > MAX_BALLOTS) {
      setGenMessage(`Escribe una cantidad entre ${min} y ${MAX_BALLOTS}.`);
      return;
    }

    const isExtra = (v) => isStandardBallot(v) && Number(v.carton_value) > total;
    const extras = values.filter(isExtra).length;
    const dropExtras =
      extras > 0 &&
      window.confirm(`Ya tienes ${extras} balotas con números mayores a ${total}. ¿Quitarlas?`);
    const list = dropExtras ? values.filter((v) => !isExtra(v)) : [...values];

    // Las que ya existen conservan su _id y solo cambian de tipo; las personalizadas no se tocan.
    const indexByValue = new Map(list.map((v, i) => [String(v.carton_value), i]));
    let added = 0;
    let changed = 0;
    buildBallots(kind, total, side, disabledPositions).forEach((ball) => {
      const index = indexByValue.get(ball.carton_value);
      if (index === undefined) {
        list.push(ball);
        added++;
        return;
      }
      const old = list[index];
      const sameKind =
        old.ballot_value === ball.ballot_value && (kind !== "bingo" || String(old.positions) === String(ball.positions));
      if (!isStandardBallot(old) || sameKind) return;
      list[index] = { ...old, ballot_value: ball.ballot_value, positions: ball.positions };
      changed++;
    });

    if (added || changed || dropExtras) updateBingo((prev) => ({ ...prev, bingo_values: list }));
    const done = [
      added && `${added} agregadas`,
      changed && `${changed} actualizadas`,
      dropExtras && `${extras} quitadas`,
    ].filter(Boolean);
    setGenMessage(done.length ? `Balotas: ${done.join(", ")}.` : "Esas balotas ya estaban agregadas.");
  }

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
    if (window.confirm(`¿Quitar las ${values.length} balotas?`)) {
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
        className={`flex flex-wrap items-start gap-3 sm:flex-nowrap rounded-2xl border px-4 py-3 text-sm ${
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
          Tienes <strong>{values.length}</strong> {values.length === 1 ? "balota" : "balotas"}. Cada
          cartón tiene <strong>{needed}</strong> casillas con valor
          {enough
            ? values.length > needed
              ? ", así que los cartones saldrán distintos entre sí."
              : "; con exactamente esa cantidad todos los cartones tendrán las mismas balotas. Agrega más para que varíen."
            : `: agrega al menos ${needed - values.length} más para que no queden casillas vacías.`}
        </p>
        {values.length === 0 && (
          <button
            type="button"
            onClick={addRecommended}
            className="ml-auto shrink-0 rounded-xl bg-amber-500 px-4 py-2 font-semibold text-white hover:bg-amber-600"
          >
            Agregar {DEFAULT_BALLOTS[side]} balotas
          </button>
        )}
      </div>

      <SectionCard>
        <SectionTitle
          title="Agregar balotas"
          hint={`La forma rápida de armar el juego. Para un cartón de ${side}x${side} recomendamos ${DEFAULT_BALLOTS[side]} balotas.`}
        />
        <form onSubmit={generate} className="flex flex-wrap items-end gap-4">
          <div className="flex flex-col gap-1 text-sm font-medium text-gray-700">
            Tipo de balotas
            <Segmented options={BALLOT_KINDS} value={kind} onChange={setKind} />
          </div>
          <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
            Cantidad
            <input
              type="number"
              min="1"
              max={MAX_BALLOTS}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-28 rounded-xl border border-gray-300 px-3 py-2.5 focus:border-indigo-600 focus:ring-indigo-600"
            />
          </label>
          <button
            type="submit"
            className="rounded-xl bg-gray-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-gray-800"
          >
            Agregar balotas
          </button>
        </form>
        <p className="mt-3 text-sm text-gray-500">
          {kind === "bingo"
            ? `Cada balota lleva la letra de su columna (${[..."BINGO"].slice(0, side).join(", ")}) y su número solo sale en esa columna del cartón.`
            : "Balotas solo con el número, que puede salir en cualquier casilla del cartón."}
        </p>
        {genMessage && <p className="mt-2 text-sm text-gray-600">{genMessage}</p>}
      </SectionCard>

      <SectionCard>
        <SectionTitle
          title="Edición de balotas avanzada"
          hint="Personaliza balota por balota. Cada una es también una casilla posible del cartón."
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
                <PlusIcon className="h-4 w-4" /> Balota personalizada
              </button>
            </div>
          }
        />

        <div className="mb-5 rounded-xl bg-gray-50 p-4">
          <ul className="grid gap-4 sm:grid-cols-3">
            {ADVANCED_OPTIONS.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-2.5">
                <Icon className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600" />
                <div className="text-sm">
                  <p className="font-semibold text-gray-900">{title}</p>
                  <p className="text-gray-600">{text}</p>
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-gray-600">
            Usa «Balota personalizada» para crear una nueva o el lápiz para editar una de la lista. También puedes
            mostrar algo distinto en la balota y en el cartón (por ejemplo, una pista y su respuesta) y elegir en qué
            casillas puede caer.
          </p>
        </div>

        {values.length === 0 ? (
          <div className="rounded-xl border-2 border-dashed border-gray-200 px-6 py-10 text-center text-sm text-gray-500">
            Aún no hay balotas. Agrégalas arriba o crea una personalizada.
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
                        aria-label="Editar balota"
                      >
                        <PencilSquareIcon className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeValue(index)}
                        className="rounded-lg p-2 text-red-500 hover:bg-red-50"
                        aria-label="Quitar balota"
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
