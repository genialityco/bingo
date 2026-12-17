// Tema visual de la cuadrícula del cartón: estilos predefinidos, fuentes y
// helpers que convierten bingo_appearance.grid_style en estilos inline.
// Lo usan el cartón del jugador, la vista del anfitrión y el editor.

// Fuentes disponibles para los números y la fila de letras (Google Fonts).
export const CARD_FONTS = [
  { id: "system", label: "Sistema", family: "inherit", weight: 800 },
  { id: "anton", label: "Condensada", family: "'Anton', sans-serif", weight: 400, google: "Anton" },
  { id: "playfair", label: "Serif elegante", family: "'Playfair Display', serif", weight: 900, google: "Playfair+Display:wght@900" },
  { id: "alfa", label: "Serif retro", family: "'Alfa Slab One', serif", weight: 400, google: "Alfa+Slab+One" },
  { id: "lilita", label: "Redondeada", family: "'Lilita One', sans-serif", weight: 400, google: "Lilita+One" },
  { id: "bungee", label: "Urbana", family: "'Bungee', sans-serif", weight: 400, google: "Bungee" },
];

const fontById = (id) => CARD_FONTS.find((f) => f.id === id) || CARD_FONTS[0];

// Carga la fuente de Google Fonts una sola vez por página.
export const ensureCardFont = (id) => {
  const font = fontById(id);
  if (!font.google || typeof document === "undefined") return;
  const linkId = `card-font-${font.id}`;
  if (document.getElementById(linkId)) return;
  const link = document.createElement("link");
  link.id = linkId;
  link.rel = "stylesheet";
  link.href = `https://fonts.googleapis.com/css2?family=${font.google}&display=swap`;
  document.head.appendChild(link);
};

export const NUMBER_EFFECTS = [
  { id: "none", label: "Ninguno" },
  { id: "shadow", label: "Sombra" },
  { id: "outline", label: "Contorno" },
  { id: "glow", label: "Brillo neón" },
];

// Estilo "Clásico": es el aspecto que tenía el cartón antes de existir grid_style,
// así que los bingos viejos se siguen viendo igual.
const CLASSIC = {
  font: "system",
  number_colors: ["#1f2937"],
  number_color_mode: "column",
  number_effect: "none",
  effect_color: "#000000",
  cell_bg: "#ffffff",
  cell_opacity: 0.85,
  cell_border_color: "#ffffff",
  cell_border_width: 1,
  cell_radius: 6,
  grid_gap: 6,
  marked_color: "#6366f1",
  header_enabled: false,
  header_text: "BINGO",
  header_colors: ["#4f46e5"],
  header_text_color: "#ffffff",
};

// Estilo de los bingos nuevos: marca Kinemo. Sin fila de letras, porque el título
// por defecto (public/kinemo/carton-banner.svg) ya trae B-I-N-G-O.
export const KINEMO_STYLE = {
  preset: "kinemo",
  number_colors: ["#0B0E16"],
  cell_bg: "#F0EDE5",
  cell_opacity: 1,
  cell_border_color: "#F0EDE5",
  cell_radius: 2,
  marked_color: "#F07F09",
  header_colors: ["#F49A32"],
  header_text_color: "#0B0E16",
};

// Cada estilo predefinido rellena grid_style y, opcionalmente, el color de fondo.
export const CARD_PRESETS = [
  {
    id: "kinemo",
    label: "Kinemo",
    background_color: "#12151F",
    style: { ...CLASSIC, ...KINEMO_STYLE },
  },
  {
    id: "classic",
    label: "Clásico",
    background_color: "#1e293b",
    style: CLASSIC,
  },
  {
    id: "grunge",
    label: "Grunge",
    background_color: "#ece3cf",
    style: {
      ...CLASSIC,
      font: "anton",
      number_colors: ["#141414"],
      cell_bg: "#f3ecdc",
      cell_opacity: 1,
      cell_border_color: "#1a1a1a",
      cell_border_width: 2,
      cell_radius: 0,
      grid_gap: 0,
      marked_color: "#b91c1c",
      header_enabled: true,
      header_colors: ["#f3ecdc"],
      header_text_color: "#141414",
    },
  },
  {
    id: "neon",
    label: "Neón",
    background_color: "#0d0620",
    style: {
      ...CLASSIC,
      font: "playfair",
      number_colors: ["#b6ff2e", "#ff4fb4", "#ffe34d"],
      number_color_mode: "alternate",
      number_effect: "glow",
      cell_bg: "#05010d",
      cell_opacity: 0.75,
      cell_border_color: "#c084fc",
      cell_border_width: 2,
      cell_radius: 14,
      grid_gap: 8,
      marked_color: "#22d3ee",
      header_enabled: true,
      header_colors: ["#1b0d38"],
      header_text_color: "#f5b4ff",
    },
  },
  {
    id: "street",
    label: "Callejero",
    background_color: "#ff4fa3",
    style: {
      ...CLASSIC,
      font: "lilita",
      number_colors: ["#e8338f", "#f59e0b", "#22a447", "#f97316", "#8b5cf6"],
      number_color_mode: "alternate",
      number_effect: "outline",
      effect_color: "#111111",
      cell_bg: "#fff8e6",
      cell_opacity: 1,
      cell_border_color: "#111111",
      cell_border_width: 3,
      cell_radius: 4,
      grid_gap: 4,
      marked_color: "#e8338f",
      header_enabled: true,
      header_colors: ["#ef4444", "#06b6d4", "#facc15", "#14b8a6", "#8b5cf6"],
      header_text_color: "#fde047",
    },
  },
  {
    id: "retro",
    label: "Retro",
    background_color: "#f4efe3",
    style: {
      ...CLASSIC,
      font: "alfa",
      number_colors: ["#111111"],
      cell_bg: "#fbf8f0",
      cell_opacity: 1,
      cell_border_color: "#2a2a2a",
      cell_border_width: 2,
      cell_radius: 0,
      grid_gap: 0,
      marked_color: "#d62828",
      header_enabled: true,
      header_colors: ["#d62828", "#2a7d4f", "#2f8fb5", "#f2b31b", "#111111"],
      header_text_color: "#ffffff",
    },
  },
];

// grid_style guardado + valores por defecto (los campos vacíos usan "Clásico").
export const resolveGridStyle = (gridStyle) => {
  const merged = { ...CLASSIC };
  Object.entries(gridStyle || {}).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "" && !(Array.isArray(v) && v.length === 0)) {
      merged[k] = v;
    }
  });
  return merged;
};

// "#rrggbb" + opacidad -> "rgba(...)". Acepta "#rgb"; otros formatos se devuelven tal cual.
export const withOpacity = (color, opacity = 1) => {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color || "");
  if (!m) return color;
  let hex = m[1];
  if (hex.length === 3) hex = hex.split("").map((c) => c + c).join("");
  const n = parseInt(hex, 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${opacity})`;
};

export const fontStyle = (gs) => {
  const font = fontById(gs.font);
  // lining-nums: algunas serif (Playfair) dibujan cifras de estilo antiguo, desalineadas.
  return { fontFamily: font.family, fontWeight: font.weight, fontVariantNumeric: "lining-nums" };
};

// Color del número según su posición en el cartón.
export const numberColor = (gs, index, cols) => {
  const colors = gs.number_colors?.length ? gs.number_colors : CLASSIC.number_colors;
  const i = gs.number_color_mode === "alternate" ? index : index % cols;
  return colors[i % colors.length];
};

// Estilos del texto (número, texto o letra de la cabecera) con su efecto.
export const textEffectStyle = (gs, color) => {
  switch (gs.number_effect) {
    case "shadow":
      return { textShadow: `2px 2px 0 ${withOpacity(gs.effect_color, 0.45)}` };
    case "outline":
      return {
        WebkitTextStroke: `2px ${gs.effect_color}`,
        paintOrder: "stroke fill",
        textShadow: `2px 3px 0 ${gs.effect_color}`,
      };
    case "glow":
      return { textShadow: `0 0 4px ${color}, 0 0 12px ${color}, 0 0 22px ${withOpacity(color, 0.6)}` };
    default:
      return {};
  }
};

// Contenedor de la cuadrícula. Sin separación (gap 0) los bordes se dibujan como
// líneas de tabla: el fondo del contenedor es el color del borde y asoma entre casillas.
export const gridContainerStyle = (gs) => {
  if (gs.grid_gap === 0 && gs.cell_border_width > 0) {
    return {
      gap: gs.cell_border_width,
      padding: gs.cell_border_width,
      backgroundColor: gs.cell_border_color,
      borderRadius: gs.cell_radius,
      overflow: "hidden",
    };
  }
  return { gap: gs.grid_gap };
};

export const cellStyle = (gs) => {
  const tableLines = gs.grid_gap === 0 && gs.cell_border_width > 0;
  return {
    backgroundColor: withOpacity(gs.cell_bg, gs.cell_opacity),
    borderRadius: tableLines ? 0 : gs.cell_radius,
    border: tableLines || !gs.cell_border_width
      ? "none"
      : `${gs.cell_border_width}px solid ${gs.cell_border_color}`,
  };
};

// Letras de la cabecera, una por columna (se completan con vacío si faltan).
export const headerLetters = (gs, cols) =>
  Array.from({ length: cols }, (_, i) => (gs.header_text || "")[i] || "");
