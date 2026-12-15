import mongoose, { Schema } from "mongoose";

const bingoCardboardSchema = new mongoose.Schema({
  playerName: { type: String, required: true },
  bingoId: {
    type: Schema.Types.ObjectId,
    ref: "BingoTemplate",
    required: true,
  },
  cardboard_code: {
    type: String,
    required: true,
  },
  game_card_values: {
    type: [{ type: mongoose.Schema.Types.Mixed }],
    required: true,
  },
  game_marked_squares: {
    type: [{ type: mongoose.Schema.Types.Mixed }],
    required: true,
  },
  userId: { type: String, required: true },
  // Distribución del bingo con la que se generó (utils/cardLayout.js).
  layout_key: { type: String, default: null },
  // Sube cada vez que el servidor reemplaza el cartón: así no se guardan encima las
  // marcas que un jugador tenía pendientes del cartón anterior.
  card_version: { type: Number, default: 0 },
  updated_at: { type: Date, default: Date.now },
  created_at: { type: Date, default: Date.now },
});

// Búsquedas que hace cada jugador al entrar: su cartón en este bingo, o por código.
bingoCardboardSchema.index({ userId: 1, bingoId: 1 });
bingoCardboardSchema.index({ bingoId: 1 });
bingoCardboardSchema.index({ cardboard_code: 1 });

const BingoCardboard = mongoose.model("BingoCardboard", bingoCardboardSchema);

export default BingoCardboard;
