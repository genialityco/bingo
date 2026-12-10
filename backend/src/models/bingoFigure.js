import mongoose from "mongoose";

const bingoFigureSchema = new mongoose.Schema({
  title: { type: String, required: true },
  format: { type: String, required: true },
  image: { type: String, required: true },
  index_to_validate: [{ type: Number, required: true }],
  category: { type: String, required: true },
  // uid de Firebase del organizador. Sin dueño = figura del catálogo, visible
  // para todos y que nadie puede editar desde la API.
  creator_id: { type: String, default: null },
  updated_at: { type: Date, default: Date.now },
  created_at: { type: Date, default: Date.now },
});

bingoFigureSchema.index({ creator_id: 1 });

const BingoFigure = mongoose.model("BingoFigures", bingoFigureSchema);

export default BingoFigure;
