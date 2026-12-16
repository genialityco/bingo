import { useContext, useMemo, useState } from "react";
import { ChevronDownIcon } from "@heroicons/react/24/outline";
import { NewBingoContext } from "../../context/NewBingoContext";
import { sideOf } from "../../editorUtils";
import { PlayerBingoCard } from "../../../playerBingoView/components/PlayerBingoCard";
import { sampleCard as buildSampleCard } from "../../../../utils/sampleCard";
import { SectionCard, SectionTitle } from "./SectionCard";
import GridStyleEditor from "./GridStyleEditor";
import StageBackgroundCard from "./StageBackgroundCard";
import ImageField from "./ImageField";
import CodeStyleCard from "./CodeStyleCard";

const PRESET_COLORS = ["#1e293b", "#4f46e5", "#0891b2", "#16a34a", "#ca8a04", "#dc2626", "#db2777", "#7c3aed"];

// Paso 3: cómo se ve el cartón del jugador. Primero lo esencial (estilo y logo);
// el resto queda en "Más opciones de diseño" para no abrumar a quien empieza.
const AppearanceSection = () => {
  const { bingo, updateBingo } = useContext(NewBingoContext);
  const appearance = bingo.bingo_appearance || {};
  const side = sideOf(bingo.dimensions);
  const freeCount = bingo.positions_disabled?.length || 0;
  const [showAdvanced, setShowAdvanced] = useState(false);

  const setField = (field, value) =>
    updateBingo((prev) => ({
      ...prev,
      bingo_appearance: { ...prev.bingo_appearance, [field]: value },
    }));

  // Arrastrar el número del cartón en la vista previa.
  const moveCode = (x, y) =>
    updateBingo((prev) => ({
      ...prev,
      bingo_appearance: {
        ...prev.bingo_appearance,
        code_style: { ...prev.bingo_appearance?.code_style, x, y },
      },
    }));

  // Cartón de ejemplo con los valores actuales y un par de casillas marcadas.
  const sampleCard = useMemo(
    () =>
      buildSampleCard({
        dimensions: bingo.dimensions,
        bingo_values: bingo.bingo_values,
        positions_disabled: bingo.positions_disabled,
      }),
    [bingo.dimensions, bingo.bingo_values, bingo.positions_disabled]
  );

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_20rem]">
      <div className="flex flex-col gap-5">
        <GridStyleEditor
          appearance={appearance}
          side={side}
          updateBingo={updateBingo}
          setField={setField}
          advanced={showAdvanced}
        />

        {!showAdvanced && (
          <SectionCard>
            <SectionTitle
              title="Logo del evento"
              hint="Opcional. Una imagen horizontal que aparece arriba del cartón, por ejemplo el logo de tu empresa o evento."
            />
            <ImageField
              label="Encabezado"
              hint="Se recomienda una imagen más ancha que alta."
              value={appearance.banner}
              onChange={(v) => setField("banner", v)}
              wide
            />
          </SectionCard>
        )}

        <button
          type="button"
          onClick={() => setShowAdvanced((v) => !v)}
          aria-expanded={showAdvanced}
          className="flex items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-gray-300 bg-white px-4 py-3 text-sm font-semibold text-gray-700 hover:border-gray-400 hover:text-gray-900"
        >
          {showAdvanced ? "Ocultar opciones avanzadas" : "Más opciones de diseño (colores, imágenes, fondo de pantalla…)"}
          <ChevronDownIcon className={`h-4 w-4 transition ${showAdvanced ? "rotate-180" : ""}`} />
        </button>

        {showAdvanced && (
        <>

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

        <CodeStyleCard appearance={appearance} setField={setField} />

        <StageBackgroundCard appearance={appearance} setField={setField} />
        </>
        )}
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
            cardboardCode="K7PQ4M"
            onMoveCode={moveCode}
          />
        </div>
      </div>
    </div>
  );
};

export default AppearanceSection;
