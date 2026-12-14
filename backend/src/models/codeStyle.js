import mongoose from "mongoose";

const { Schema } = mongoose;

const color = { type: String, maxlength: 32 };

// Diseño y ubicación del número del cartón (bingo_appearance.code_style).
// Compartido por Bingo y BingoTemplate. Sin code_style, el número se muestra
// como siempre: etiqueta oscura sobre el pie.
export const codeStyleSchema = new Schema(
  {
    // Posición en % del espacio disponible: 0,0 = arriba a la izquierda; 100,100 = abajo a la derecha.
    x: { type: Number, min: 0, max: 100 },
    y: { type: Number, min: 0, max: 100 },
    label: { type: String, maxlength: 24 },
    layout: { type: String, enum: ["stacked", "inline"] },
    // Tamaño del número en % del ancho del cartón.
    size: { type: Number, min: 2, max: 10 },
    text_color: color,
    label_color: color,
    bg_color: color,
    bg_color_2: color,
    bg_opacity: { type: Number, min: 0, max: 1 },
    border_color: color,
    border_width: { type: Number, min: 0, max: 6 },
    radius: { type: Number, min: 0, max: 32 },
  },
  { _id: false }
);
