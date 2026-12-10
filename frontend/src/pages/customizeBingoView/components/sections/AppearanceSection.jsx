import { useContext, useMemo } from "react";
import { PhotoIcon } from "@heroicons/react/24/outline";
import { NewBingoContext } from "../../context/NewBingoContext";
import { sideOf, readImageFile } from "../../editorUtils";
import { PlayerBingoCard } from "../../../playerBingoView/components/PlayerBingoCard";
import { SectionCard, SectionTitle } from "./SectionCard";
import GridStyleEditor from "./GridStyleEditor";
import StageBackgroundCard from "./StageBackgroundCard";

const PRESET_COLORS = ["#1e293b", "#4f46e5", "#0891b2", "#16a34a", "#ca8a04", "#dc2626", "#db2777", "#7c3aed"];

// Fila para elegir, cambiar o quitar una imagen de la apariencia.
const ImageField = ({ label, hint, value, onChange, wide = false }) => {
  const onFile = async (e) => {
    const file = e.target.files?.[0];
    if (file) onChange(await readImageFile(file));
    e.target.value = "";
  };

  return (
    <div className="flex items-center gap-4 py-4 first:pt-0 last:pb-0">
      <div
        className={`flex shrink-0 items-center justify-center overflow-hidden rounded-lg border border-gray-200 bg-gray-50 ${
          wide ? "h-14 w-28" : "h-14 w-14"
        }`}
      >
        {value ? (
          <img src={value} alt="" className="h-full w-full object-cover" />
        ) : (
          <PhotoIcon className="h-6 w-6 text-gray-300" />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-gray-900">{label}</p>
        <p className="text-sm text-gray-500">{hint}</p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1 sm:flex-row sm:items-center">
        <label className="cursor-pointer rounded-lg border border-gray-300 px-3 py-1.5 text-sm font-semibold text-gray-700 hover:bg-gray-50">
          {value ? "Cambiar" : "Subir"}
          <input type="file" accept="image/*" className="hidden" onChange={onFile} />
        </label>
        {value && (
          <button
            type="button"
            onClick={() => onChange("")}
            className="rounded-lg px-2 py-1.5 text-sm font-semibold text-red-600 hover:bg-red-50"
          >
            Quitar
          </button>
        )}
      </div>
    </div>
  );
};

// Paso 3: cómo se ve el cartón del jugador.
const AppearanceSection = () => {
  const { bingo, updateBingo } = useContext(NewBingoContext);
  const appearance = bingo.bingo_appearance || {};
  const side = sideOf(bingo.dimensions);
  const freeCount = bingo.positions_disabled?.length || 0;

  const setField = (field, value) =>
    updateBingo((prev) => ({
      ...prev,
      bingo_appearance: { ...prev.bingo_appearance, [field]: value },
    }));

  // Cartón de ejemplo con los valores actuales y un par de casillas marcadas.
  const sampleCard = useMemo(() => {
    const free = new Map((bingo.positions_disabled || []).map((p) => [p.position, p]));
    const values = bingo.bingo_values || [];
    let next = 0;
    return Array.from({ length: side * side }, (_, i) => {
      if (free.has(i)) {
        return { value: "Disabled", default_image: free.get(i).default_image || null, isMarked: true };
      }
      const v = values.length ? values[next++ % values.length] : null;
      return {
        value: v ? v.carton_value : String(i + 1),
        type: v ? v.carton_type : "default",
        isMarked: i === 1 || i === side + 2,
      };
    });
  }, [bingo.bingo_values, bingo.positions_disabled, side]);

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_20rem]">
      <div className="flex flex-col gap-5">
        <GridStyleEditor appearance={appearance} side={side} updateBingo={updateBingo} />

        <SectionCard>
          <SectionTitle
            title="Color de fondo"
            hint="Se usa como fondo si no subes una imagen de fondo."
          />
          <div className="flex flex-wrap items-center gap-2">
            {PRESET_COLORS.map((color) => (
              <button
                key={color}
                type="button"
                onClick={() => setField("background_color", color)}
                aria-label={`Color ${color}`}
                className={`h-9 w-9 rounded-full border-2 transition ${
                  appearance.background_color === color
                    ? "scale-110 border-gray-900"
                    : "border-white shadow ring-1 ring-gray-200"
                }`}
                style={{ backgroundColor: color }}
              />
            ))}
            <label className="ml-1 flex items-center gap-2 rounded-lg border border-gray-300 px-2.5 py-1.5 text-sm text-gray-700">
              <input
                type="color"
                value={appearance.background_color || "#1e293b"}
                onChange={(e) => setField("background_color", e.target.value)}
                className="h-6 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
              />
              Otro
            </label>
          </div>
        </SectionCard>

        <SectionCard>
          <SectionTitle
            title="Imágenes"
            hint="Todas son opcionales. Para el encabezado y el pie se recomiendan imágenes horizontales."
          />
          <div className="divide-y divide-gray-100">
            <ImageField
              label="Encabezado"
              hint="Banner arriba del cartón, ideal para el logo del evento."
              value={appearance.banner}
              onChange={(v) => setField("banner", v)}
              wide
            />
            <ImageField
              label="Fondo"
              hint="Reemplaza al color del cartón."
              value={appearance.background_image}
              onChange={(v) => setField("background_image", v)}
            />
            <ImageField
              label="Marca"
              hint="Aparece sobre las casillas marcadas (y en las libres sin imagen ni texto propios). Sin imagen se muestra una X del color de la marca."
              value={appearance.dial_image}
              onChange={(v) => setField("dial_image", v)}
            />
            <ImageField
              label="Pie"
              hint="Franja debajo del cartón, por ejemplo para patrocinadores."
              value={appearance.footer}
              onChange={(v) => setField("footer", v)}
              wide
            />
          </div>
        </SectionCard>

        <SectionCard>
          <SectionTitle
            title="Casillas libres"
            hint={
              freeCount
                ? "Qué se muestra en las celdas libres. Si subes imagen, se usa en lugar del texto."
                : "Tu cartón no tiene celdas libres; puedes crearlas en el paso Cartón."
            }
          />
          <div className="divide-y divide-gray-100">
            <ImageField
              label="Imagen"
              hint="Por ejemplo una estrella o el logo del evento."
              value={appearance.free_cell_image}
              onChange={(v) => setField("free_cell_image", v)}
            />
            <div className="flex flex-col gap-2 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-semibold text-gray-900">Texto</p>
                <p className="text-sm text-gray-500">Se muestra si no hay imagen.</p>
              </div>
              <input
                type="text"
                value={appearance.free_cell_text || ""}
                maxLength={40}
                onChange={(e) => setField("free_cell_text", e.target.value)}
                placeholder="Ej.: Casilla libre"
                className="w-full rounded-lg border border-gray-300 px-3 py-1.5 focus:border-indigo-600 focus:ring-indigo-600 sm:w-56"
              />
            </div>
          </div>
        </SectionCard>

        <StageBackgroundCard appearance={appearance} setField={setField} />
      </div>

      <div className="lg:sticky lg:top-40 lg:self-start">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
          Vista previa del jugador
        </p>
        <div className="pointer-events-none rounded-2xl bg-gray-900 p-4">
          <PlayerBingoCard
            bingoCard={sampleCard}
            rows={side}
            cols={side}
            bingoAppearance={appearance}
            onMarkSquare={() => {}}
            cardboardCode="12345"
          />
        </div>
      </div>
    </div>
  );
};

export default AppearanceSection;
