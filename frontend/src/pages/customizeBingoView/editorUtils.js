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
