// Número del cartón: diseño y ubicación (bingo_appearance.code_style y code_image).
// Esquema en backend/src/models/codeStyle.js.
export const DEFAULT_CODE_STYLE = {
  x: 96,
  y: 3,
  label: "Cartón N.º",
  layout: "stacked",
  size: 5,
  text_color: "#ffffff",
  label_color: "#ffffff",
  bg_color: "#4f46e5",
  bg_color_2: "#4f46e5",
  bg_opacity: 1,
  border_color: "#ffffff",
  border_width: 0,
  radius: 10,
};

// Completa los campos que falten. La etiqueta vacía se respeta (solo se ve el número).
export const resolveCodeStyle = (style) => {
  const merged = { ...DEFAULT_CODE_STYLE };
  Object.entries(style || {}).forEach(([k, v]) => {
    if (v !== undefined && v !== null && (v !== "" || k === "label")) merged[k] = v;
  });
  return merged;
};
