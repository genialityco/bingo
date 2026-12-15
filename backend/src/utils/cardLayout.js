// Distribución de los cartones: tamaño, casillas libres y balotas del bingo.
// Si cambia, los cartones ya repartidos dejan de servir y se generan otros.
const { createHash } = require("crypto");
const { syncCard } = require("./cardValues");

const cellCount = (bingo) => {
  const [rows, cols] = String(bingo.dimensions || "5x5").split("x").map(Number);
  return rows * cols;
};
const freeCells = (bingo) => new Map((bingo.positions_disabled || []).map((p) => [p.position, p]));

// Cambia solo con lo que obliga a repartir de nuevo: corregir el texto o la imagen
// de una balota conserva su _id, y el cartón lo refleja con syncCard.
function layoutKey(bingo) {
  const free = [...freeCells(bingo).keys()].sort((a, b) => a - b);
  const values = (bingo.bingo_values || []).map((v) => `${v._id}:${(v.positions || []).join(",")}`).sort();
  return createHash("sha1").update(JSON.stringify([bingo.dimensions, free, values])).digest("hex");
}

// ¿Se puede jugar este cartón con la configuración actual?
function fitsLayout(cells, bingo) {
  const free = freeCells(bingo);
  if (!Array.isArray(cells) || cells.length !== cellCount(bingo)) return false;
  const values = new Map((bingo.bingo_values || []).map((v) => [String(v._id), v]));
  return syncCard(cells, bingo.bingo_values).every((cell, i) => {
    const isFree = cell?.value === "Disabled";
    if (isFree || free.has(i)) return isFree && free.has(i);
    const value = cell?._id && values.get(String(cell._id));
    return !!value && (!value.positions?.length || value.positions.includes(i));
  });
}

function shuffled(list) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// Cartón nuevo. Mismas reglas que generateBingoCard en PlayerBingoPage.jsx: primero
// las balotas con casillas fijas y después el resto, en las casillas que queden.
function generateCard(bingo) {
  const free = freeCells(bingo);
  const card = Array.from({ length: cellCount(bingo) }, (_, i) =>
    free.has(i)
      ? { value: "Disabled", _id: null, isMarked: false, default_image: free.get(i).default_image, type: null, marked: true }
      : { value: null, _id: null, isMarked: false, default_image: null, type: null }
  );
  const used = new Set();
  const place = (value, i) => {
    card[i] = { ...card[i], value: value.carton_value, type: value.carton_type, _id: String(value._id) };
    used.add(value.carton_value);
  };
  const values = shuffled(bingo.bingo_values || []);
  for (const value of values.filter((v) => v.positions?.length)) {
    if (used.has(value.carton_value)) continue;
    const i = value.positions.find((p) => card[p] && card[p].value === null);
    if (i !== undefined) place(value, i);
  }
  const empty = card.flatMap((cell, i) => (cell.value === null ? [i] : []));
  for (const value of values.filter((v) => !v.positions?.length)) {
    if (!empty.length) break;
    if (!used.has(value.carton_value)) place(value, empty.pop());
  }
  return card;
}

module.exports = { layoutKey, fitsLayout, generateCard };
