// Color de una balota: por rango del número (1-75), como las balotas reales,
// o un color estable por balota si no es numérica.
const RANGE_COLORS = ["#2563eb", "#dc2626", "#7c3aed", "#16a34a", "#ea580c"];
const EXTRA_COLORS = ["#0891b2", "#db2777", "#ca8a04", "#4f46e5", "#059669", "#e11d48"];

const hash = (s = "") => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

export const ballColor = (ballot) => {
  if (!ballot) return "#475569";
  // "B12", "O-70"…: color por la letra de la columna, como en el bingo clásico.
  const lettered = /^([BINGO])\s*-?\s*\d+$/i.exec(String(ballot.ballot_value).trim());
  if (ballot.ballot_type !== "image" && lettered) {
    return RANGE_COLORS["BINGO".indexOf(lettered[1].toUpperCase())];
  }
  const n = Number(ballot.ballot_value);
  if (ballot.ballot_type !== "image" && Number.isInteger(n) && n >= 1 && n <= 75) {
    return RANGE_COLORS[Math.floor((n - 1) / 15)];
  }
  return EXTRA_COLORS[hash(ballot._id || ballot.ballot_value) % EXTRA_COLORS.length];
};

// Estados de un "¡Bingo!" cantado por un jugador.
export const CLAIM = { VALIDATING: "validating", WINNER: "winner", NOT_YET: "not_yet" };

// --- Ajuste del texto dentro de un círculo -------------------------------
// Se mide el ancho real con la fuente de la página (canvas), en "em" a 900 de peso,
// para que letras anchas como O, N, B o M no se corten.
let measureCtx = null;
const widthCache = new Map();

const textWidthEm = (text) => {
  if (widthCache.has(text)) return widthCache.get(text);
  let w;
  if (typeof document === "undefined") {
    w = text.length * 0.75; // sin DOM: estimación conservadora
  } else {
    measureCtx ||= document.createElement("canvas").getContext("2d");
    const family = getComputedStyle(document.body).fontFamily || "sans-serif";
    measureCtx.font = `900 100px ${family}`;
    w = measureCtx.measureText(text).width / 100;
  }
  widthCache.set(text, w);
  return w;
};

// Reparte las palabras en n líneas lo más parejas posible (sin partir palabras).
const splitLines = (words, n) => {
  if (n === 1 || words.length <= 1) return [words.join(" ")];
  const total = textWidthEm(words.join(" "));
  const target = total / n;
  const lines = [];
  let current = [];
  words.forEach((word, i) => {
    const candidate = [...current, word].join(" ");
    const remainingWords = words.length - i;
    const remainingLines = n - lines.length;
    if (current.length && textWidthEm(candidate) > target * 1.05 && remainingLines > 1 && remainingWords >= 1) {
      lines.push(current.join(" "));
      current = [word];
    } else {
      current.push(word);
    }
  });
  if (current.length) lines.push(current.join(" "));
  return lines;
};

// Letra más grande con la que el texto cabe en un círculo de diámetro "box".
// Devuelve las líneas a dibujar: nunca se corta ni se agregan puntos suspensivos.
export const fitText = (text, box, maxRatio = 0.56) => {
  const words = String(text ?? "").trim().split(/\s+/).filter(Boolean);
  if (!words.length) return { fontSize: box * 0.4, lines: [""] };
  let best = null;
  for (let n = 1; n <= Math.min(3, words.length); n++) {
    const lines = splitLines(words, n);
    const widest = Math.max(...lines.map(textWidthEm));
    // Una línea puede usar casi todo el diámetro; varias, menos (el círculo se estrecha).
    const usableWidth = box * (lines.length === 1 ? 0.82 : 0.74);
    const usableHeight = box * 0.72;
    const fontSize = Math.min(usableWidth / widest, usableHeight / (lines.length * 1.08), box * maxRatio);
    if (!best || fontSize > best.fontSize + 0.5) best = { fontSize, lines };
  }
  return best;
};

// Valor que no cabe legible en una balota pequeña (se muestra como ficha con texto).
export const isLongText = (ballot) =>
  !!ballot && ballot.ballot_type !== "image" && String(ballot.ballot_value).length > 4;
