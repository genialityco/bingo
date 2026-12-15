// Utilidades compartidas por las secciones del editor de bingos.

export const SIZES = ["3x3", "4x4", "5x5"];

export const GRID_COLS = {
  3: "grid-cols-3",
  4: "grid-cols-4",
  5: "grid-cols-5",
};

// "5x5" -> 5
export const sideOf = (dimensions) => parseInt(dimensions?.[0], 10) || 5;

// Celdas del cartón que necesitan un valor (las libres no).
export const playableCells = (bingo) => {
  const side = sideOf(bingo.dimensions);
  return side * side - (bingo.positions_disabled?.length || 0);
};

// Balotas que se proponen al crear el juego según el tamaño del cartón.
export const DEFAULT_BALLOTS = { 3: 40, 4: 55, 5: 70 };

export const BALLOT_KINDS = [
  { id: "bingo", label: "Bingo" },
  { id: "numbers", label: "Números" },
];

// Balotas del 1 al `amount`. "bingo": repartidas por columnas, con su letra en la
// balota (B1, I15…) y solo en las casillas no libres de esa columna.
export const buildBallots = (kind, amount, side, freeCells = []) => {
  const base = Math.floor(amount / side);
  const extra = amount % side; // las primeras columnas llevan una balota más
  const columnOf = (n) => {
    const inBigColumns = extra * (base + 1);
    return n <= inBigColumns
      ? Math.floor((n - 1) / (base + 1))
      : extra + Math.floor((n - 1 - inBigColumns) / base);
  };
  return Array.from({ length: amount }, (_, i) => {
    const value = String(i + 1);
    const ball = { carton_value: value, carton_type: "default", ballot_value: value, ballot_type: "default", positions: [] };
    if (kind !== "bingo") return ball;
    const col = columnOf(i + 1);
    return {
      ...ball,
      ballot_value: `${"BINGO"[col]}${value}`,
      positions: Array.from({ length: side }, (_, row) => row * side + col).filter((p) => !freeCells.includes(p)),
    };
  });
};

// Balota creada con "Agregar balotas" (25, B7…), no una personalizada.
export const isStandardBallot = (v) =>
  v.carton_type === "default" &&
  v.ballot_type === "default" &&
  /^\d+$/.test(v.carton_value) &&
  String(v.ballot_value).replace(/^[BINGO]\s*-?\s*/i, "") === String(v.carton_value);

export const VALUE_TYPES = [
  { id: "default", label: "Número" },
  { id: "text", label: "Texto" },
  { id: "image", label: "Imagen" },
];

export const typeLabel = (type) =>
  VALUE_TYPES.find((t) => t.id === type)?.label || "—";

// Lee un archivo de imagen como data URL (se sube a Firebase al guardar).
export const readImageFile = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
