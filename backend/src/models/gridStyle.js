import mongoose from "mongoose";

const { Schema } = mongoose;

// Estilo de la cuadrícula del cartón (casillas, números y fila de letras).
// Compartido por Bingo y BingoTemplate dentro de bingo_appearance.grid_style.
// Todo es opcional: el frontend completa lo que falte con el estilo "Clásico".
const colorList = {
  type: [String],
  default: undefined,
  validate: {
    validator: (v) => !v || (v.length <= 10 && v.every((c) => c.length <= 32)),
    message: "Máximo 10 colores",
  },
};

export const gridStyleSchema = new Schema(
  {
    preset: { type: String, maxlength: 32 },
    font: { type: String, maxlength: 32 },
    number_colors: colorList,
    // "column": un color por columna; "alternate": van rotando casilla por casilla.
    number_color_mode: { type: String, enum: ["column", "alternate"] },
    number_effect: { type: String, enum: ["none", "shadow", "outline", "glow"] },
    effect_color: { type: String, maxlength: 32 },
    cell_bg: { type: String, maxlength: 32 },
    cell_opacity: { type: Number, min: 0, max: 1 },
    cell_border_color: { type: String, maxlength: 32 },
    cell_border_width: { type: Number, min: 0, max: 8 },
    cell_radius: { type: Number, min: 0, max: 32 },
    grid_gap: { type: Number, min: 0, max: 16 },
    marked_color: { type: String, maxlength: 32 },
    header_enabled: { type: Boolean },
    header_text: { type: String, maxlength: 5 },
    header_colors: colorList,
    header_text_color: { type: String, maxlength: 32 },
  },
  { _id: false }
);
