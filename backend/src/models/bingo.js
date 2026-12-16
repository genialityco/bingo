import mongoose from "mongoose";
import { gridStyleSchema } from "./gridStyle";
import { codeStyleSchema } from "./codeStyle";

const { Schema, Types } = mongoose;

// Subesquemas
const bingoAppearanceSchema = new Schema({
  background_color: { type: String, default: "#00bcd4" },
  background_image: { type: String, default: null },
  banner: {
    type: String,
    default:
      "https://firebasestorage.googleapis.com/v0/b/magnetic-be10a.appspot.com/o/bingo%2Fimages%2Fdefault%2FBanner_Bingo.jpg?alt=media&token=6db9ac84-6b19-46ee-986d-3b8fd581721d",
  },
  footer: {
    type: String,
    default:
      "https://firebasestorage.googleapis.com/v0/b/magnetic-be10a.appspot.com/o/bingo%2Fimages%2Fdefault%2FFooter_Bingo.jpg?alt=media&token=6b485484-8417-417a-bf67-8da901257f8a",
  },
  dial_image: { type: String, default: null },
  // Imagen o texto de las celdas libres (tienen prioridad sobre positions_disabled[].default_image).
  free_cell_image: { type: String, default: null },
  free_cell_text: { type: String, default: null, maxlength: 40 },
  grid_style: { type: gridStyleSchema, default: undefined },
  // Fila de letras con imágenes: una de fondo para toda la fila y/o una por
  // columna en lugar de la letra ("" = esa columna muestra su letra).
  header_image: { type: String, default: null },
  header_images: {
    type: [String],
    default: undefined,
    validate: { validator: (v) => !v || v.length <= 5, message: "Máximo 5 imágenes" },
  },
  // Con imagen de fondo, si las letras se dibujan encima (null = sí).
  header_show_letters: { type: Boolean, default: null },
  // Número del cartón: diseño/ubicación e imagen de fondo opcional.
  code_style: { type: codeStyleSchema, default: undefined },
  code_image: { type: String, default: null },
  // Pantalla del anfitrión (la que se comparte en la llamada): imagen de fondo
  // y cuánto se oscurece (0-0.9) para que se lea el contenido encima.
  stage_background: { type: String, default: null },
  stage_overlay: { type: Number, min: 0, max: 0.9, default: null },
  // Logos de la marca a los lados de la balota actual (hasta 3) y si van sobre una
  // placa blanca (para logos oscuros sobre la pantalla oscura).
  stage_logos: {
    type: [String],
    default: undefined,
    validate: { validator: (v) => !v || v.length <= 3, message: "Máximo 3 logos" },
  },
  stage_logos_plate: { type: Boolean, default: null },
});

const bingoValueSchema = new Schema({
  _id: { type: Schema.Types.ObjectId, default: () => new Types.ObjectId() },
  carton_value: { type: String, required: true },
  carton_type: {
    type: String,
    enum: ["default", "text", "image"],
    required: true,
  },
  ballot_value: { type: String, required: true },
  ballot_type: {
    type: String,
    enum: ["default", "text", "image"],
    required: true,
  },
  positions: { type: Array, required: false },
});

const bingoPositionsDisabledSchema = new Schema({
  position: {
    type: Number,
    required: false,
  },
  default_image: {
    type: String,
    default:
      "https://firebasestorage.googleapis.com/v0/b/magnetic-be10a.appspot.com/o/logos%2FLOGOS%20MAGNETIC-03.png?alt=media&token=2cc96a2f-cc4f-4883-8ce1-3bd2f8b07a6f",
  },
});

// Esquema principal
const bingoSchema = new Schema({
  // Información básica
  name: {
    type: String,
    required: true,
  },
  capacity: {
    type: Number,
    required: true,
  },
  bingo_code: {
    type: String,
    required: true,
  },

  // Tiempos
  start_time: {
    type: Date,
    default: Date.now,
  },
  end_time: {
    type: Date,
  },

  // Juego
  bingo_figure: {
    type: Schema.Types.ObjectId,
    ref: "BingoFigures",
    required: false,
  },
  rules: { type: String, required: false },
  history_of_ballots: [String],
  number_of_winners: {
    type: Number,
    default: 0,
  },
  winners: [
    {
      type: Schema.Types.ObjectId,
    },
  ],

  // Configuraciones adicionales
  // uid de Firebase del organizador dueño. Sin dueño = catálogo (solo plantillas y figuras).
  creator_id: { type: String, default: null },
  bingo_appearance: {
    type: bingoAppearanceSchema,
    default: () => ({}),
  },
  bingo_values: [bingoValueSchema],
  positions_disabled: [bingoPositionsDisabledSchema],
  dimensions: { type: String, default: "5x5" },

  // Configuración general
  is_template: {
    type: Boolean,
    default: false,
  },
  is_public: {
    type: Boolean,
    default: true,
  },

  // Última vez que se repartieron cartones nuevos: los jugadores la comparan con la suya.
  cards_updated_at: { type: Date, default: null },

  // Metadatos
  updated_at: { type: Date, default: Date.now },
  created_at: { type: Date, default: Date.now },
});

// Los jugadores entran por el código del bingo.
bingoSchema.index({ bingo_code: 1 });
// Panel del organizador: "mis bingos".
bingoSchema.index({ creator_id: 1 });

const Bingo = mongoose.model("Bingo", bingoSchema);

export default Bingo;
