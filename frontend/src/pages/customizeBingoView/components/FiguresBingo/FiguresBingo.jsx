import { useContext, useEffect, useMemo, useState } from "react";
import { v4 as uuidv4 } from "uuid";
import { TrashIcon, InformationCircleIcon } from "@heroicons/react/24/outline";
import { NewBingoContext } from "../../context/NewBingoContext";
import { useLoading } from "../../../../context/LoadingContext";
import { useAuth } from "../../../../context/AuthContext";
import bingoFigureServices from "../../../../services/bingoFigureServices";
import { uploadBase64ImageToFirebase } from "../../../../utils/validationImageExternalUrl";
import { SIZES, GRID_COLS, sideOf, readImageFile } from "../../editorUtils";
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

// Figuras para ganar: crear las propias y ver las disponibles. La figura de
// cada partida se elige en el panel de juego.
const FiguresBingo = () => {
  const { bingo } = useContext(NewBingoContext);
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

  const grouped = useMemo(
    () =>
      figures
        .filter((f) => f.format === filterFormat)
        .reduce((acc, f) => {
          const key = f.category || "Sin categoría";
          (acc[key] ||= []).push(f);
          return acc;
        }, {}),
    [figures, filterFormat]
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
          Una figura indica qué casillas debe completar un jugador para cantar bingo. La figura de
          cada partida se elige al jugar, desde el panel del anfitrión. Aquí puedes crear figuras
          propias, que quedan disponibles para todos tus bingos.
        </p>
      </div>

      <SectionCard>
        <SectionTitle title="Crear figura" />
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

      <SectionCard>
        <SectionTitle
          title="Figuras disponibles"
          action={<Segmented options={formatOptions} value={filterFormat} size="sm" onChange={setFilterFormat} />}
        />
        {filterFormat !== bingoFormat && (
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
                  return (
                    <div key={figure._id} className="group relative rounded-xl border border-gray-200 p-3">
                      {mine && (
                        <button
                          type="button"
                          onClick={() => handleDelete(figure)}
                          className="absolute right-2 top-2 rounded-full bg-white p-1.5 text-red-500 opacity-0 shadow transition hover:bg-red-50 focus:opacity-100 group-hover:opacity-100"
                          aria-label={`Eliminar ${figure.title}`}
                        >
                          <TrashIcon className="h-4 w-4" />
                        </button>
                      )}
                      <img src={figure.image} alt="" className="mx-auto h-20 w-full object-contain" />
                      <p className="mt-2 truncate text-sm font-medium text-gray-900">{figure.title}</p>
                      <p className="text-xs text-gray-500">{mine ? "Mía" : "Catálogo"}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          ))
        ) : (
          <p className="text-sm text-gray-500">No hay figuras de {filterFormat}.</p>
        )}
      </SectionCard>
    </div>
  );
};

export default FiguresBingo;
