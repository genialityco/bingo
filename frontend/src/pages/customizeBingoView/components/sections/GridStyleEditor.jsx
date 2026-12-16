import { useEffect } from "react";
import { PhotoIcon, PlusIcon, XMarkIcon } from "@heroicons/react/24/outline";
import {
  CARD_FONTS,
  CARD_PRESETS,
  NUMBER_EFFECTS,
  ensureCardFont,
  fontStyle,
  headerLetters,
  resolveGridStyle,
  textEffectStyle,
  withOpacity,
} from "../../../../utils/cardTheme";
import { readImageFile } from "../../editorUtils";
import { SectionCard, SectionTitle, Segmented } from "./SectionCard";
import { ColorInput, Field, Slider } from "./StyleControls";
import ImageField from "./ImageField";

const MAX_COLORS = 5;

// Lista de 1 a MAX_COLORS colores (números o cabecera).
const ColorList = ({ colors, onChange, label }) => (
  <>
    {colors.map((color, i) => (
      <span key={i} className="relative">
        <ColorInput
          value={color}
          label={`${label} ${i + 1}`}
          onChange={(c) => onChange(colors.map((old, j) => (j === i ? c : old)))}
        />
        {colors.length > 1 && (
          <button
            type="button"
            onClick={() => onChange(colors.filter((_, j) => j !== i))}
            aria-label={`Quitar ${label.toLowerCase()} ${i + 1}`}
            className="absolute -right-1.5 -top-1.5 rounded-full bg-gray-700 p-0.5 text-white hover:bg-red-600"
          >
            <XMarkIcon className="h-2.5 w-2.5" />
          </button>
        )}
      </span>
    ))}
    {colors.length < MAX_COLORS && (
      <button
        type="button"
        onClick={() => onChange([...colors, colors[colors.length - 1]])}
        aria-label={`Agregar ${label.toLowerCase()}`}
        className="flex h-9 w-9 items-center justify-center rounded-lg border border-dashed border-gray-300 text-gray-500 hover:border-gray-400 hover:text-gray-700"
      >
        <PlusIcon className="h-4 w-4" />
      </button>
    )}
  </>
);

// Una casilla por columna para subir la imagen que reemplaza a su letra.
// header_images guarda "" en las columnas sin imagen.
const HeaderColumnImages = ({ images, letters, onChange }) => {
  const setAt = (i, value) => {
    const next = Array.from({ length: letters.length }, (_, j) => (j === i ? value : images[j] || ""));
    onChange(next.some(Boolean) ? next : []);
  };

  const onFile = (i) => async (e) => {
    const file = e.target.files?.[0];
    if (file) setAt(i, await readImageFile(file));
    e.target.value = "";
  };

  return (
    <div className="flex flex-wrap gap-2">
      {letters.map((letter, i) => (
        <span key={i} className="relative">
          <label
            title={images[i] ? "Cambiar imagen" : `Imagen para la columna ${i + 1}`}
            className="flex h-14 w-14 cursor-pointer items-center justify-center overflow-hidden rounded-lg border-2 border-dashed border-gray-300 bg-gray-50 hover:border-gray-400"
          >
            {images[i] ? (
              <img src={images[i]} alt="" className="h-full w-full object-contain" />
            ) : (
              <span className="flex flex-col items-center leading-none text-gray-400">
                <span className="text-lg font-bold">{letter || "–"}</span>
                <PhotoIcon className="mt-0.5 h-3.5 w-3.5" />
              </span>
            )}
            <input type="file" accept="image/*" className="hidden" onChange={onFile(i)} />
          </label>
          {images[i] && (
            <button
              type="button"
              onClick={() => setAt(i, "")}
              aria-label={`Quitar imagen de la columna ${i + 1}`}
              className="absolute -right-1.5 -top-1.5 rounded-full bg-gray-700 p-0.5 text-white hover:bg-red-600"
            >
              <XMarkIcon className="h-2.5 w-2.5" />
            </button>
          )}
        </span>
      ))}
    </div>
  );
};

// Muestra en miniatura de un estilo predefinido.
const PresetThumb = ({ preset }) => {
  const gs = resolveGridStyle(preset.style);
  const cells = [7, 18, 34, 52, 67, 12];
  return (
    <div className="rounded-lg p-1.5" style={{ backgroundColor: preset.background_color }}>
      {gs.header_enabled && (
        <div className="mb-0.5 grid grid-cols-3 gap-0.5">
          {["B", "I", "N"].map((l, i) => (
            <span
              key={l}
              className="flex h-4 items-center justify-center text-[10px] leading-none"
              style={{
                backgroundColor: gs.header_colors[i % gs.header_colors.length],
                color: gs.header_text_color,
                ...fontStyle(gs),
              }}
            >
              {l}
            </span>
          ))}
        </div>
      )}
      <div className="grid grid-cols-3 gap-0.5">
        {cells.map((n, i) => {
          const color = gs.number_colors[i % gs.number_colors.length];
          return (
            <span
              key={n}
              className="flex h-6 items-center justify-center text-[11px] leading-none"
              style={{
                backgroundColor: withOpacity(gs.cell_bg, gs.cell_opacity),
                border: `1px solid ${gs.cell_border_color}`,
                borderRadius: Math.min(gs.cell_radius, 6),
                color,
                ...fontStyle(gs),
                ...textEffectStyle({ ...gs, number_effect: gs.number_effect === "outline" ? "none" : gs.number_effect }, color),
              }}
            >
              {n}
            </span>
          );
        })}
      </div>
    </div>
  );
};

// Estilo predefinido + ajustes finos de la cuadrícula y la fila de letras.
// advanced = false: solo los estilos predefinidos (vista simple del editor).
const GridStyleEditor = ({ appearance, side, updateBingo, setField, advanced = true }) => {
  const gs = resolveGridStyle(appearance.grid_style);
  const showLetters = !appearance.header_image || appearance.header_show_letters !== false;
  const activePreset = appearance.grid_style?.preset || (appearance.grid_style ? "custom" : "classic");

  // Las fuentes se cargan para que los botones y la vista previa las muestren.
  useEffect(() => {
    CARD_FONTS.forEach((f) => ensureCardFont(f.id));
  }, []);

  const setStyle = (field, value) =>
    updateBingo((prev) => ({
      ...prev,
      bingo_appearance: {
        ...prev.bingo_appearance,
        grid_style: {
          ...resolveGridStyle(prev.bingo_appearance?.grid_style),
          [field]: value,
          preset: "custom",
        },
      },
    }));

  const applyPreset = (preset) =>
    updateBingo((prev) => ({
      ...prev,
      bingo_appearance: {
        ...prev.bingo_appearance,
        background_color: preset.background_color,
        grid_style: { ...preset.style, preset: preset.id },
      },
    }));

  return (
    <>
      <SectionCard>
        <SectionTitle
          title="Estilo del cartón"
          hint={
            advanced
              ? "Elige un punto de partida y ajústalo abajo. Cambia el color de fondo, las casillas, los números y la fila de letras; tus imágenes se mantienen."
              : "Toca un estilo para aplicarlo. Mira a la derecha cómo lo verán los jugadores."
          }
        />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
          {CARD_PRESETS.map((preset) => {
            const active = activePreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset)}
                aria-pressed={active}
                className={`rounded-xl border-2 p-2 text-left transition ${
                  active ? "border-indigo-600 bg-indigo-50" : "border-gray-200 hover:border-gray-300"
                }`}
              >
                <PresetThumb preset={preset} />
                <span className="mt-1.5 block text-sm font-semibold text-gray-900">{preset.label}</span>
              </button>
            );
          })}
        </div>
        {activePreset === "custom" && (
          <p className="mt-3 text-sm text-gray-500">Estás usando un estilo personalizado.</p>
        )}
      </SectionCard>

      {advanced && (
      <>
      <SectionCard>
        <SectionTitle title="Números" hint="Cómo se ven los valores de texto y número de las casillas." />
        <div className="divide-y divide-gray-100">
          <Field label="Fuente" stacked>
            <div className="flex flex-wrap gap-2">
              {CARD_FONTS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setStyle("font", f.id)}
                  aria-pressed={gs.font === f.id}
                  title={f.label}
                  className={`flex min-w-[5.5rem] flex-col items-center justify-center gap-1 rounded-lg px-2 py-2 border-2 transition ${
                    gs.font === f.id ? "border-indigo-600 bg-indigo-50" : "border-gray-200 hover:border-gray-300"
                  }`}
                >
                  <span className="text-xl leading-tight text-gray-900" style={{ fontFamily: f.family, fontWeight: f.weight, fontVariantNumeric: "lining-nums" }}>
                    42
                  </span>
                  <span className="whitespace-nowrap text-[11px] leading-none text-gray-500">{f.label}</span>
                </button>
              ))}
            </div>
          </Field>
          <Field
            label="Colores"
            hint={gs.number_colors.length > 1 ? "Con varios colores, elige cómo se reparten." : "Agrega más colores para combinarlos."}
          >
            <ColorList colors={gs.number_colors} label="Color" onChange={(c) => setStyle("number_colors", c)} />
          </Field>
          {gs.number_colors.length > 1 && (
            <Field label="Reparto de colores">
              <Segmented
                size="sm"
                value={gs.number_color_mode}
                onChange={(v) => setStyle("number_color_mode", v)}
                options={[
                  { id: "column", label: "Por columna" },
                  { id: "alternate", label: "Alternados" },
                ]}
              />
            </Field>
          )}
          <Field label="Efecto">
            <Segmented size="sm" value={gs.number_effect} onChange={(v) => setStyle("number_effect", v)} options={NUMBER_EFFECTS} />
            {(gs.number_effect === "shadow" || gs.number_effect === "outline") && (
              <ColorInput value={gs.effect_color} label="Color del efecto" onChange={(c) => setStyle("effect_color", c)} />
            )}
          </Field>
        </div>
      </SectionCard>

      <SectionCard>
        <SectionTitle title="Casillas" hint="Fondo, bordes y separación de la cuadrícula." />
        <div className="divide-y divide-gray-100">
          <Field label="Fondo de la casilla">
            <ColorInput value={gs.cell_bg} label="Fondo de la casilla" onChange={(c) => setStyle("cell_bg", c)} />
            <Slider value={gs.cell_opacity} min={0} max={1} step={0.05} unit="%" onChange={(v) => setStyle("cell_opacity", v)} />
          </Field>
          <Field label="Borde">
            <ColorInput value={gs.cell_border_color} label="Color del borde" onChange={(c) => setStyle("cell_border_color", c)} />
            <Slider value={gs.cell_border_width} min={0} max={6} onChange={(v) => setStyle("cell_border_width", v)} />
          </Field>
          <Field label="Esquinas redondeadas">
            <Slider value={gs.cell_radius} min={0} max={24} onChange={(v) => setStyle("cell_radius", v)} />
          </Field>
          <Field label="Separación" hint="En 0 los bordes se dibujan como líneas de tabla.">
            <Slider value={gs.grid_gap} min={0} max={12} onChange={(v) => setStyle("grid_gap", v)} />
          </Field>
          <Field label="Color de la marca" hint="La X al marcar una casilla (si no subes imagen de marca).">
            <ColorInput value={gs.marked_color} label="Color de la marca" onChange={(c) => setStyle("marked_color", c)} />
          </Field>
        </div>
      </SectionCard>

      <SectionCard>
        <SectionTitle
          title="Fila de letras"
          hint="Una letra (o imagen) encima de cada columna, como el B-I-N-G-O clásico."
          action={
            <Segmented
              size="sm"
              value={gs.header_enabled ? "on" : "off"}
              onChange={(v) => setStyle("header_enabled", v === "on")}
              options={[
                { id: "off", label: "Oculta" },
                { id: "on", label: "Visible" },
              ]}
            />
          }
        />
        {gs.header_enabled && (
          <div className="divide-y divide-gray-100">
            <Field label="Letras" hint={`Una por columna (${side}). Las columnas con imagen la muestran en su lugar.`}>
              <input
                type="text"
                value={gs.header_text}
                maxLength={side}
                onChange={(e) => setStyle("header_text", e.target.value.toUpperCase())}
                className="w-32 rounded-lg border border-gray-300 px-3 py-1.5 font-semibold tracking-[0.3em] focus:border-indigo-600 focus:ring-indigo-600"
              />
            </Field>
            <Field
              label="Imágenes por columna"
              hint="Opcional: una imagen en lugar de cada letra (por ejemplo logos de patrocinadores)."
              stacked
            >
              <HeaderColumnImages
                images={appearance.header_images || []}
                letters={headerLetters(gs, side)}
                onChange={(list) => setField("header_images", list)}
              />
            </Field>
            <ImageField
              label="Imagen de fondo de la fila"
              hint="Una sola imagen detrás de toda la fila. Se recomienda horizontal."
              value={appearance.header_image}
              onChange={(v) => setField("header_image", v)}
              wide
            />
            {appearance.header_image && (
              <Field label="Letras sobre la imagen" hint="Ocúltalas si tu imagen ya trae las letras.">
                <Segmented
                  size="sm"
                  value={showLetters ? "on" : "off"}
                  onChange={(v) => setField("header_show_letters", v === "on")}
                  options={[
                    { id: "on", label: "Visibles" },
                    { id: "off", label: "Ocultas" },
                  ]}
                />
              </Field>
            )}
            {!appearance.header_image && (
              <Field label="Color de fondo" hint="Uno para todas o uno por letra.">
                <ColorList colors={gs.header_colors} label="Fondo de letra" onChange={(c) => setStyle("header_colors", c)} />
              </Field>
            )}
            {showLetters && (
              <Field label="Color de las letras">
                <ColorInput value={gs.header_text_color} label="Color de las letras" onChange={(c) => setStyle("header_text_color", c)} />
              </Field>
            )}
          </div>
        )}
      </SectionCard>
      </>
      )}
    </>
  );
};

export default GridStyleEditor;
