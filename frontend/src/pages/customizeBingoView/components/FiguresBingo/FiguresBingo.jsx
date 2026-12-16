import { useContext, useEffect, useMemo, useState } from "react";
import { v4 as uuidv4 } from "uuid";
import { TrashIcon, InformationCircleIcon, ChevronDownIcon, CheckCircleIcon } from "@heroicons/react/24/outline";
import { NewBingoContext } from "../../context/NewBingoContext";
import { useLoading } from "../../../../context/LoadingContext";
import { useAuth } from "../../../../context/AuthContext";
import bingoFigureServices from "../../../../services/bingoFigureServices";
import bingoServices from "../../../../services/bingoService";
import { uploadBase64ImageToFirebase } from "../../../../utils/validationImageExternalUrl";
import { SIZES, GRID_COLS, sideOf, readImageFile, figureId } from "../../editorUtils";
import { SectionCard, SectionTitle, Segmented } from "../sections/SectionCard";

// Dibuja la figura (casillas elegidas) como PNG, para no exigir una imagen aparte.
const drawFigure = (side, cells) => {
  const size = 300;
  const gap = 8;
  const cell = (size - gap * (side + 1)) / side;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#111827";
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < side * side; i++) {
    const x = gap + (i % side) * (cell + gap);
    const y = gap + Math.floor(i / side) * (cell + gap);
    ctx.fillStyle = cells.includes(i) ? "#6366f1" : "#ffffff";
    ctx.fillRect(x, y, cell, cell);
  }
  return canvas.toDataURL("image/png");
};

const emptyForm = (format) => ({ title: "", category: "", format, cells: [], image: "" });

// Figuras para ganar. En un bingo se elige aquí (o en el panel de juego) con cuál
// se gana; se guarda al instante. También se pueden crear figuras propias.
const FiguresBingo = ({ isTemplate = false, bingoId }) => {
  const { bingo, patchSaved } = useContext(NewBingoContext);
  const selectable = !isTemplate && !!bingoId;
  const selectedId = figureId(bingo.bingo_figure);
  const [showCreate, setShowCreate] = useState(false);
  const [choosing, setChoosing] = useState(null);
  const { showLoading, hideLoading } = useLoading();
  const { user } = useAuth();
  const bingoFormat = bingo?.dimensions || "5x5";

  const [figures, setFigures] = useState([]);
  const [filterFormat, setFilterFormat] = useState(bingoFormat);
  const [form, setForm] = useState(() => emptyForm(bingoFormat));
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");

  // Si el bingo cambia de tamaño (o termina de cargar), seguirlo.
  useEffect(() => {
    setFilterFormat(bingoFormat);
    setForm((f) => (f.cells.length ? f : { ...f, format: bingoFormat }));
  }, [bingoFormat]);

  const loadFigures = async () => {
    try {
      setFigures((await bingoFigureServices.getAllFigures()) || []);
    } catch {
      setError("No se pudieron cargar las figuras.");
    }
  };

  useEffect(() => {
    loadFigures();
  }, []);

  // En un bingo solo sirven las figuras de su tamaño.
  const shownFormat = selectable ? bingoFormat : filterFormat;
  const grouped = useMemo(
    () =>
      figures
        .filter((f) => f.format === shownFormat)
        .reduce((acc, f) => {
          const key = f.category || "Sin categoría";
          (acc[key] ||= []).push(f);
          return acc;
        }, {}),
    [figures, shownFormat]
  );

  const side = sideOf(form.format);

  const toggleCell = (i) =>
    setForm((f) => ({
      ...f,
      cells: f.cells.includes(i) ? f.cells.filter((c) => c !== i) : [...f.cells, i],
    }));

  const handleCreate = async (e) => {
    e.preventDefault();
    setError("");
    if (!form.title.trim()) return setError("Ponle un nombre a la figura.");
    if (!form.cells.length) return setError("Marca las casillas que forman la figura.");

    setIsSaving(true);
    showLoading();
    try {
      const cells = [...form.cells].sort((a, b) => a - b);
      const image = await uploadBase64ImageToFirebase(
        form.image || drawFigure(side, cells),
        uuidv4()
      );
      await bingoFigureServices.createFigure({
        title: form.title.trim(),
        category: form.category.trim() || "Mis figuras",
        format: form.format,
        image,
        index_to_validate: cells,
      });
      setForm(emptyForm(form.format));
      setFilterFormat(form.format);
      await loadFigures();
    } catch {
      setError("No se pudo crear la figura. Intenta de nuevo.");
    } finally {
      hideLoading();
      setIsSaving(false);
    }
  };

  // La figura no forma parte del guardado del editor: se guarda sola, como en el panel de juego.
  const chooseFigure = async (figure) => {
    if (!selectable || figure._id === selectedId || figure.format !== bingoFormat) return;
    setError("");
    setChoosing(figure._id);
    try {
      await bingoServices.updateBingo(bingoId, { bingo_figure: figure._id }, showLoading, hideLoading);
      patchSaved({ bingo_figure: figure });
    } catch {
      setError("No se pudo elegir la figura. Intenta de nuevo.");
    } finally {
      setChoosing(null);
    }
  };

  const handleDelete = async (figure) => {
    if (!window.confirm(`¿Eliminar la figura «${figure.title}»?`)) return;
    showLoading();
    try {
      await bingoFigureServices.deleteFigure(figure._id);
      await loadFigures();
    } catch {
      setError("No se pudo eliminar la figura.");
    } finally {
      hideLoading();
    }
  };

  const formatOptions = SIZES.map((s) => ({ id: s, label: s }));

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-start gap-3 rounded-2xl border border-indigo-100 bg-indigo-50 px-4 py-3 text-sm text-indigo-900">
        <InformationCircleIcon className="mt-0.5 h-5 w-5 shrink-0" />
        <p>
          La figura indica qué casillas debe completar un jugador para cantar bingo (por ejemplo,
          todo el cartón o las cuatro esquinas).{" "}
          {selectable
            ? "Elige una abajo: se guarda al instante y también puedes cambiarla durante la partida."
            : "La figura de cada partida se elige en el bingo, no en la plantilla."}
        </p>
      </div>

      {selectable && (
        <div
          className={`flex items-center gap-4 rounded-2xl border p-4 ${
            bingo.bingo_figure?.title ? "border-green-200 bg-green-50" : "border-amber-200 bg-amber-50"
          }`}
        >
          {bingo.bingo_figure?.image ? (
            <img src={bingo.bingo_figure.image} alt="" className="h-16 w-16 rounded-lg bg-white object-contain p-1" />
          ) : (
            <span className="flex h-16 w-16 items-center justify-center rounded-lg bg-white text-xs text-gray-400">—</span>
          )}
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Se gana con</p>
            <p className="text-lg font-bold text-gray-900">{bingo.bingo_figure?.title || "Sin figura"}</p>
            {!bingo.bingo_figure?.title && (
              <p className="text-sm text-amber-800">Elige una figura: sin ella nadie puede ganar.</p>
            )}
          </div>
        </div>
      )}
      {error && !showCreate && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      <SectionCard>
        <SectionTitle
          title={selectable ? "Elige la figura para ganar" : "Figuras disponibles"}
          hint={selectable ? `Figuras para cartones de ${bingoFormat}.` : undefined}
          action={
            selectable ? undefined : (
              <Segmented options={formatOptions} value={filterFormat} size="sm" onChange={setFilterFormat} />
            )
          }
        />
        {!selectable && filterFormat !== bingoFormat && (
          <p className="mb-3 text-sm text-amber-700">
            Este bingo es de {bingoFormat}: solo podrá usar figuras de ese formato.
          </p>
        )}
        {Object.keys(grouped).length ? (
          Object.entries(grouped).map(([category, items]) => (
            <div key={category} className="mb-5 last:mb-0">
              <h3 className="mb-2 text-sm font-semibold text-gray-700">{category}</h3>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {items.map((figure) => {
                  const mine = figure.creator_id && figure.creator_id === user?.uid;
                  const selected = selectable && figure._id === selectedId;
                  const body = (
                    <>
                      <img src={figure.image} alt="" className="mx-auto h-20 w-full object-contain" />
                      <p className="mt-2 truncate text-sm font-medium text-gray-900">{figure.title}</p>
                      <p className="text-xs text-gray-500">
                        {selected ? "Elegida" : choosing === figure._id ? "Guardando…" : mine ? "Mía" : "Catálogo"}
                      </p>
                    </>
                  );
                  return (
                    <div
                      key={figure._id}
                      className={`group relative rounded-xl border-2 transition ${
                        selected ? "border-green-500 bg-green-50" : "border-gray-200 hover:border-gray-300"
                      }`}
                    >
                      {selectable ? (
                        <button
                          type="button"
                          onClick={() => chooseFigure(figure)}
                          disabled={!!choosing}
                          aria-pressed={selected}
                          className="block w-full p-3 text-left"
                        >
                          {body}
                        </button>
                      ) : (
                        <div className="p-3">{body}</div>
                      )}
                      {selected && <CheckCircleIcon className="absolute left-2 top-2 h-6 w-6 text-green-600" />}
                      {mine && !selected && (
                        <button
                          type="button"
                          onClick={() => handleDelete(figure)}
                          className="absolute right-2 top-2 rounded-full bg-white p-1.5 text-red-500 opacity-0 shadow transition hover:bg-red-50 focus:opacity-100 group-hover:opacity-100"
                          aria-label={`Eliminar ${figure.title}`}
                        >
                          <TrashIcon className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))
        ) : (
          <p className="text-sm text-gray-500">No hay figuras de {shownFormat}.</p>
        )}
      </SectionCard>

      <button
        type="button"
        onClick={() => setShowCreate((v) => !v)}
        aria-expanded={showCreate}
        className="flex items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-gray-300 bg-white px-4 py-3 text-sm font-semibold text-gray-700 hover:border-gray-400 hover:text-gray-900"
      >
        {showCreate ? "Ocultar" : "¿No está la que buscas? Crea una figura propia"}
        <ChevronDownIcon className={`h-4 w-4 transition ${showCreate ? "rotate-180" : ""}`} />
      </button>

      {showCreate && (
      <SectionCard>
        <SectionTitle title="Crear figura" hint="Toca las casillas que forman la figura. Queda disponible para todos tus bingos." />
        <form onSubmit={handleCreate} className="grid gap-6 md:grid-cols-[auto_1fr]">
          <div className="flex flex-col items-start gap-3">
            <Segmented
              options={formatOptions}
              value={form.format}
              size="sm"
              onChange={(format) => setForm((f) => ({ ...f, format, cells: [] }))}
            />
            <div className={`grid ${GRID_COLS[side]} w-56 gap-1.5 rounded-xl bg-gray-900 p-2.5`}>
              {Array.from({ length: side * side }, (_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => toggleCell(i)}
                  aria-pressed={form.cells.includes(i)}
                  aria-label={`Casilla ${i + 1}`}
                  className={`aspect-square rounded-md transition ${
                    form.cells.includes(i) ? "bg-indigo-500" : "bg-white hover:bg-indigo-100"
                  }`}
                />
              ))}
            </div>
            <p className="text-xs text-gray-500">
              {form.cells.length} {form.cells.length === 1 ? "casilla" : "casillas"} ·{" "}
              {form.cells.length > 0 && (
                <button
                  type="button"
                  className="font-semibold text-indigo-600"
                  onClick={() => setForm((f) => ({ ...f, cells: [] }))}
                >
                  Limpiar
                </button>
              )}
            </p>
          </div>

          <div className="flex max-w-md flex-col gap-4">
            <label className="flex flex-col gap-1.5 text-sm font-medium text-gray-700">
              Nombre
              <input
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="Ej.: Letra T"
                className="rounded-xl border border-gray-300 px-4 py-2.5 focus:border-indigo-600 focus:ring-indigo-600"
              />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-medium text-gray-700">
              Categoría <span className="font-normal text-gray-500">(opcional)</span>
              <input
                value={form.category}
                onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                placeholder="Mis figuras"
                className="rounded-xl border border-gray-300 px-4 py-2.5 focus:border-indigo-600 focus:ring-indigo-600"
              />
            </label>
            <div className="text-sm">
              <p className="font-medium text-gray-700">
                Imagen <span className="font-normal text-gray-500">(opcional)</span>
              </p>
              <p className="text-gray-500">Si no subes una, se genera a partir de las casillas.</p>
              <div className="mt-2 flex items-center gap-3">
                {form.image && (
                  <img src={form.image} alt="" className="h-12 w-12 rounded-md border object-contain" />
                )}
                <label className="cursor-pointer rounded-lg border border-gray-300 px-3 py-1.5 font-semibold text-gray-700 hover:bg-gray-50">
                  {form.image ? "Cambiar" : "Subir imagen"}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        const image = await readImageFile(file);
                        setForm((f) => ({ ...f, image }));
                      }
                    }}
                  />
                </label>
                {form.image && (
                  <button
                    type="button"
                    className="font-semibold text-red-600"
                    onClick={() => setForm((f) => ({ ...f, image: "" }))}
                  >
                    Quitar
                  </button>
                )}
              </div>
            </div>
            {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
            <button
              type="submit"
              disabled={isSaving}
              className="self-start rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-60"
            >
              {isSaving ? "Guardando…" : "Crear figura"}
            </button>
          </div>
        </form>
      </SectionCard>
      )}
    </div>
  );
};

export default FiguresBingo;
