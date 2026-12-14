import { resolveCodeStyle } from "../../../../utils/codeBadge";
import { resolveGridStyle } from "../../../../utils/cardTheme";
import { SectionCard, SectionTitle, Segmented } from "./SectionCard";
import { ColorInput, Field, Slider } from "./StyleControls";
import ImageField from "./ImageField";

// Diseño y ubicación del número del cartón.
const CodeStyleCard = ({ appearance, setField }) => {
  const custom = !!appearance.code_style;
  const s = resolveCodeStyle(appearance.code_style);
  const set = (field, value) => setField("code_style", { ...s, [field]: value });

  // Punto de partida acorde al cartón: colores de la fila de letras.
  const enable = () => {
    const gs = resolveGridStyle(appearance.grid_style);
    const [first] = gs.header_colors;
    const last = gs.header_colors[gs.header_colors.length - 1];
    setField("code_style", {
      ...s,
      bg_color: first,
      bg_color_2: last,
      text_color: gs.header_text_color,
      label_color: gs.header_text_color,
    });
  };

  return (
    <SectionCard>
      <SectionTitle
        title="Número del cartón"
        hint={
          custom
            ? "Arrástralo sobre la vista previa para ubicarlo donde quieras."
            : "Por defecto va en una etiqueta oscura sobre el pie. Personalízalo para cambiar su diseño y ubicación."
        }
        action={
          <Segmented
            size="sm"
            value={custom ? "on" : "off"}
            onChange={(v) => {
              if (v === "off") setField("code_style", null);
              else if (!custom) enable();
            }}
            options={[
              { id: "off", label: "Por defecto" },
              { id: "on", label: "Personalizado" },
            ]}
          />
        }
      />
      {custom && (
        <div className="divide-y divide-gray-100">
          <Field label="Posición horizontal">
            <Slider value={s.x} min={0} max={100} label="Posición horizontal" onChange={(v) => set("x", v)} unit="" />
          </Field>
          <Field label="Posición vertical">
            <Slider value={s.y} min={0} max={100} label="Posición vertical" onChange={(v) => set("y", v)} unit="" />
          </Field>
          <Field label="Tamaño">
            <Slider value={s.size} min={2} max={10} step={0.5} label="Tamaño" onChange={(v) => set("size", v)} unit="" />
          </Field>
          <Field label="Texto" hint="Acompaña al número; déjalo vacío para mostrar solo el número.">
            <input
              type="text"
              value={s.label}
              maxLength={24}
              aria-label="Texto del número del cartón"
              onChange={(e) => set("label", e.target.value)}
              className="w-40 rounded-lg border border-gray-300 px-3 py-1.5 focus:border-indigo-600 focus:ring-indigo-600"
            />
          </Field>
          <Field label="Disposición">
            <Segmented
              size="sm"
              value={s.layout}
              onChange={(v) => set("layout", v)}
              options={[
                { id: "stacked", label: "Dos líneas" },
                { id: "inline", label: "Una línea" },
              ]}
            />
          </Field>
          <Field label="Color del texto y del número">
            <ColorInput value={s.label_color} label="Color del texto" onChange={(c) => set("label_color", c)} />
            <ColorInput value={s.text_color} label="Color del número" onChange={(c) => set("text_color", c)} />
          </Field>
          <ImageField
            label="Imagen de fondo"
            hint="Opcional; reemplaza los colores de fondo."
            value={appearance.code_image}
            onChange={(v) => setField("code_image", v)}
            wide
          />
          {!appearance.code_image && (
            <Field label="Fondo" hint="Dos colores distintos forman un degradado.">
              <ColorInput value={s.bg_color} label="Primer color de fondo" onChange={(c) => set("bg_color", c)} />
              <ColorInput value={s.bg_color_2} label="Segundo color de fondo" onChange={(c) => set("bg_color_2", c)} />
              <Slider value={s.bg_opacity} min={0} max={1} step={0.05} unit="%" label="Opacidad del fondo" onChange={(v) => set("bg_opacity", v)} />
            </Field>
          )}
          <Field label="Borde">
            <ColorInput value={s.border_color} label="Color del borde" onChange={(c) => set("border_color", c)} />
            <Slider value={s.border_width} min={0} max={6} label="Grosor del borde" onChange={(v) => set("border_width", v)} />
          </Field>
          <Field label="Esquinas redondeadas">
            <Slider value={s.radius} min={0} max={32} label="Esquinas redondeadas" onChange={(v) => set("radius", v)} />
          </Field>
        </div>
      )}
    </SectionCard>
  );
};

export default CodeStyleCard;
