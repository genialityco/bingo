import mongoose, { Schema } from "mongoose";

// Histórico: una partida va desde la primera balota hasta que el anfitrión
// reinicia el bingo. Guarda copias, para que no cambie si luego se edita el bingo.
const bingoRoundSchema = new Schema({
  bingoId: { type: Schema.Types.ObjectId, ref: "Bingo", required: true },
  number: { type: Number, required: true },
  open: { type: Boolean, default: true },
  started_at: { type: Date, default: Date.now },
  ended_at: { type: Date, default: null },
  ballots: [
    {
      _id: false,
      value_id: String,
      value: String,
      type: { type: String },
      drawn_at: { type: Date, default: null },
    },
  ],
});
bingoRoundSchema.index({ bingoId: 1, number: -1 });
// Solo una partida en curso por bingo.
bingoRoundSchema.index({ bingoId: 1 }, { unique: true, partialFilterExpression: { open: true }, name: "one_open_round" });

// Cada "¡Bingo!" cantado, con su resultado.
const bingoClaimSchema = new Schema({
  bingoId: { type: Schema.Types.ObjectId, required: true },
  roundId: { type: Schema.Types.ObjectId, required: true },
  playerName: { type: String, required: true },
  cardboard_code: { type: String, default: null },
  winner: { type: Boolean, required: true },
  ballots_drawn: { type: Number, required: true },
  figure: { _id: false, title: String, image: String, index_to_validate: [Number] },
  created_at: { type: Date, default: Date.now },
});
bingoClaimSchema.index({ roundId: 1, created_at: 1 });
bingoClaimSchema.index({ bingoId: 1 });

// Cartones tal como estaban al terminar la partida (los de la partida en curso
// se leen de BingoCardboard).
const roundCardSchema = new Schema({
  bingoId: { type: Schema.Types.ObjectId, required: true },
  roundId: { type: Schema.Types.ObjectId, required: true },
  cardboard_code: { type: String, required: true },
  playerName: { type: String, required: true },
  cells: [{ type: Schema.Types.Mixed }],
});
roundCardSchema.index({ roundId: 1, cardboard_code: 1 }, { unique: true });
roundCardSchema.index({ bingoId: 1 });

export const BingoRound = mongoose.model("BingoRound", bingoRoundSchema);
export const BingoClaim = mongoose.model("BingoClaim", bingoClaimSchema);
export const BingoRoundCard = mongoose.model("BingoRoundCard", roundCardSchema);
