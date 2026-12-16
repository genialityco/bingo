// Puente entre el editor y el asistente de IA (backend/src/services/assistant.service.js).
import { CARD_PRESETS } from "../../utils/cardTheme";
import { figureId } from "./editorUtils";

// Borrador liviano para el asistente: sin imágenes (solo se indica que hay una).
// Cada balota lleva `ref` (su índice) para que el editor conserve su _id e imagen.
export const toAssistantDraft = (bingo, isTemplate = false) => ({
  isTemplate,
  name: bingo.name || "",
  dimensions: bingo.dimensions || "5x5",
  free_cells: (bingo.positions_disabled || []).map((p) => p.position),
  values: (bingo.bingo_values || []).map((v, ref) => ({
    ref,
    card: v.carton_type === "image" ? "" : v.carton_value,
    card_type: v.carton_type,
    ballot: v.ballot_type === "image" ? "" : v.ballot_value,
    ballot_type: v.ballot_type,
    positions: v.positions || [],
  })),
  style_preset: bingo.bingo_appearance?.grid_style?.preset || null,
  background_color: bingo.bingo_appearance?.background_color || null,
  free_cell_text: bingo.bingo_appearance?.free_cell_text || "",
  figure:
    !isTemplate && bingo.bingo_figure
      ? { id: figureId(bingo.bingo_figure), title: bingo.bingo_figure?.title || "" }
      : null,
});

// Aplica los cambios del asistente al bingo del editor. La figura no va aquí:
// se guarda aparte (patch.figure_id), como en el paso Figuras.
export const applyAssistantPatch = (bingo, patch = {}) => {
  const next = { ...bingo };
  if (patch.name !== undefined) next.name = patch.name;
  if (patch.dimensions) next.dimensions = patch.dimensions;
  if (patch.free_cells) {
    const old = new Map((bingo.positions_disabled || []).map((p) => [p.position, p]));
    next.positions_disabled = patch.free_cells.map((position) => old.get(position) || { position, default_image: "" });
  }
  if (patch.values) {
    const current = bingo.bingo_values || [];
    next.bingo_values = patch.values
      .map((v) => (v.ref !== undefined ? current[v.ref] && { ...current[v.ref], positions: v.positions || [] } : v))
      .filter(Boolean);
  }
  const appearance = { ...(bingo.bingo_appearance || {}) };
  if (patch.style_preset) {
    const preset = CARD_PRESETS.find((p) => p.id === patch.style_preset);
    if (preset) {
      appearance.background_color = preset.background_color;
      appearance.grid_style = { ...preset.style, preset: preset.id };
    }
  }
  if (patch.background_color) appearance.background_color = patch.background_color;
  if (patch.free_cell_text !== undefined) appearance.free_cell_text = patch.free_cell_text;
  next.bingo_appearance = appearance;
  return next;
};

// Ejemplos para quien no sabe por dónde empezar.
export const ASSISTANT_EXAMPLES = [
  "Un bingo tradicional de 75 balotas para la fiesta de fin de año de mi empresa",
  "Un bingo corto de 3x3 con nombres de frutas para niños",
  "Un bingo de productos de mi tienda con estilo neón y que se gane con cuatro esquinas",
];
