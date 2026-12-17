// Crea (o actualiza) las plantillas genéricas del catálogo y las figuras básicas.
//
// Uso (desde backend/, con el .env configurado):
//   node scripts/seed-catalog.js <correo-del-organizador>
//   node scripts/seed-catalog.js --figures [formato]   solo figuras (p. ej. --figures 3x3)
//
// - Las plantillas quedan a nombre de ese organizador (puede editarlas) y en el
//   catálogo público (is_public: true), visibles para todos los organizadores.
// - Las figuras quedan sin dueño: así funcionan las figuras del catálogo.
// Es idempotente: si se ejecuta de nuevo, actualiza por nombre en lugar de duplicar.

require("@babel/register");
require("dotenv").config();
require("dotenv").config({ path: `.env.${process.env.NODE_ENV}` });

const mongoose = require("mongoose");
const auth = require("../src/config/firebase/admin").default;
const BingoTemplate = require("../src/models/bingoTemplate").default;
const BingoFigure = require("../src/models/bingoFigure").default;

// ---------- Plantillas ----------

// Posiciones (índices por filas) de una columna en un cartón de `cols` columnas.
const columnPositions = (col, rows, cols) =>
  Array.from({ length: rows }, (_, row) => row * cols + col);

// Bingo por columnas: cada columna tiene su rango de números.
function columnBingo({ rows, cols, perColumn, letters }) {
  const values = [];
  for (let col = 0; col < cols; col++) {
    for (let i = 1; i <= perColumn; i++) {
      const n = col * perColumn + i;
      values.push({
        carton_value: String(n),
        carton_type: "default",
        // Corto: el historial de balotas muestra solo 3 caracteres.
        ballot_value: letters ? `${letters[col]}${n}` : String(n),
        ballot_type: "default",
        positions: columnPositions(col, rows, cols),
      });
    }
  }
  return values;
}

const LOTERIA = [
  "El gallo", "El diablito", "La dama", "El catrín", "El paraguas", "La sirena",
  "La escalera", "La botella", "El barril", "El árbol", "El melón", "El valiente",
  "El gorrito", "La muerte", "La pera", "La bandera", "El bandolón", "El violoncello",
  "La garza", "El pájaro", "La mano", "La bota", "La luna", "El cotorro",
  "El borracho", "El negrito", "El corazón", "La sandía", "El tambor", "El camarón",
  "Las jaras", "El músico", "La araña", "El soldado", "La estrella", "El cazo",
  "El mundo", "El apache", "El nopal", "El alacrán", "La rosa", "La calavera",
  "La campana", "El cantarito", "El venado", "El sol", "La corona", "La chalupa",
  "El pino", "El pescado", "La palma", "La maceta", "El arpa", "La rana",
];

const TEMPLATES = [
  {
    name: "Bingo clásico (75 balotas)",
    rules:
      "Cartón 5x5 con la casilla central libre. Columnas B (1-15), I (16-30), N (31-45), G (46-60) y O (61-75).",
    dimensions: "5x5",
    bingo_values: columnBingo({ rows: 5, cols: 5, perColumn: 15, letters: "BINGO" }),
    positions_disabled: [{ position: 12, default_image: "" }],
    bingo_appearance: { background_color: "#1e3a8a" },
  },
  {
    name: "Bingo rápido 4x4 (48 balotas)",
    rules: "Cartón 4x4 para partidas cortas. Cada columna tiene 12 números: 1-12, 13-24, 25-36 y 37-48.",
    dimensions: "4x4",
    bingo_values: columnBingo({ rows: 4, cols: 4, perColumn: 12 }),
    positions_disabled: [],
    bingo_appearance: { background_color: "#047857" },
  },
  {
    name: "Lotería tradicional (54 cartas)",
    rules: "Cartón 4x4 con 16 de las 54 cartas tradicionales. Se canta el nombre de cada carta.",
    dimensions: "4x4",
    bingo_values: LOTERIA.map((name, i) => {
      const label = `${i + 1}. ${name}`;
      return {
        carton_value: label,
        carton_type: "text",
        ballot_value: label,
        ballot_type: "text",
        positions: [],
      };
    }),
    positions_disabled: [],
    bingo_appearance: { background_color: "#b91c1c" },
  },
];

// ---------- Figuras ----------

// Imagen SVG de la figura: casillas marcadas en color, el resto en gris.
function figureSvg(size, indices) {
  const cell = 20;
  const gap = 3;
  const total = size * cell + (size + 1) * gap;
  const marked = new Set(indices);
  let rects = "";
  for (let i = 0; i < size * size; i++) {
    const x = gap + (i % size) * (cell + gap);
    const y = gap + Math.floor(i / size) * (cell + gap);
    const fill = marked.has(i) ? "#F49A32" : "#e5e7eb";
    rects += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3" fill="${fill}"/>`;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}"><rect width="${total}" height="${total}" rx="6" fill="#ffffff"/>${rects}</svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}

const range = (n) => Array.from({ length: n }, (_, i) => i);

function figuresFor(size) {
  const all = range(size * size);
  const last = size - 1;
  const mid = Math.floor(size / 2);
  const frame = all.filter((i) => {
    const r = Math.floor(i / size);
    const c = i % size;
    return r === 0 || c === 0 || r === last || c === last;
  });
  const list = [
    ["Cartón lleno", all],
    ["Cuatro esquinas", [0, last, last * size, size * size - 1]],
    ["Marco", frame],
  ];
  if (size % 2 === 1) {
    list.push(
      ["Letra X", [...new Set([...range(size).map((i) => i * size + i), ...range(size).map((i) => i * size + (last - i))])]],
      ["Línea central horizontal", range(size).map((c) => mid * size + c)],
      ["Línea central vertical", range(size).map((r) => r * size + mid)]
    );
  }
  if (size === 4) {
    list.push(
      ["Línea superior", [0, 1, 2, 3]],
      ["Línea inferior", [12, 13, 14, 15]],
      ["Diagonal", [0, 5, 10, 15]],
      ["Centro", [5, 6, 9, 10]],
      ["Cruz", [1, 2, 4, 5, 6, 7, 8, 9, 10, 11, 13, 14]],
      ["Rombo", [1, 2, 4, 7, 8, 11, 13, 14]],
      ["Letra X", [0, 3, 5, 6, 9, 10, 12, 15]],
      ["Letra C", [0, 1, 2, 3, 4, 8, 12, 13, 14, 15]],
      ["Letra H", [0, 3, 4, 5, 6, 7, 8, 11, 12, 15]],
      ["Letra L", [0, 4, 8, 12, 13, 14, 15]],
      ["Letra N", [0, 3, 4, 5, 7, 8, 10, 11, 12, 15]],
      ["Letra T", [0, 1, 2, 3, 5, 6, 9, 10, 13, 14]],
      ["Letra U", [0, 3, 4, 7, 8, 11, 12, 13, 14, 15]],
      ["Letra Z", [0, 1, 2, 3, 6, 9, 12, 13, 14, 15]]
    );
  }
  if (size === 3) {
    list.push(
      ["Línea superior", [0, 1, 2]],
      ["Línea inferior", [6, 7, 8]],
      ["Diagonal", [0, 4, 8]],
      ["Cruz", [1, 3, 4, 5, 7]],
      ["Letra T", [0, 1, 2, 4, 7]],
      ["Letra L", [0, 3, 6, 7, 8]],
      ["Letra U", [0, 2, 3, 5, 6, 7, 8]]
    );
  }
  return list.map(([title, indices]) => ({
    title: `${title} ${size}x${size}`,
    format: `${size}x${size}`,
    category: "Clásicas",
    index_to_validate: [...indices].sort((a, b) => a - b),
    image: figureSvg(size, indices),
    creator_id: null,
  }));
}

const FIGURES = [5, 4, 3].flatMap(figuresFor);

// Nombres con los que se crearon a mano algunas figuras del catálogo: se actualizan
// en lugar de duplicarlas, así conservan su _id.
const OLD_TITLES = { "Letra C 4x4": "Letra C", "Letra X 4x4": "Letra X" };

// ---------- Ejecución ----------

async function seedFigures(figures) {
  console.log("Figuras del catálogo:");
  for (const f of figures) {
    const result = await BingoFigure.updateOne(
      { title: { $in: [f.title, OLD_TITLES[f.title]].filter(Boolean) }, format: f.format, creator_id: null },
      { $set: { ...f, updated_at: new Date() } },
      { upsert: true }
    );
    console.log(`  ${result.upsertedCount ? "creada     " : "actualizada"}  ${f.title}  [${f.index_to_validate.join(",")}]`);
  }
}

async function figuresOnly(format) {
  const figures = format ? FIGURES.filter((f) => f.format === format) : FIGURES;
  if (!figures.length) throw new Error(`No hay figuras para el formato ${format}.`);
  await mongoose.connect(process.env.DB_URI);
  try {
    await seedFigures(figures);
  } finally {
    await mongoose.disconnect();
  }
}

// --dry: genera y valida contra los modelos sin conectarse a la base de datos.
async function dryRun() {
  for (const t of TEMPLATES) {
    const err = await new BingoTemplate({ ...t, creator_id: "dry", is_public: true }).validate().catch((e) => e);
    const [rows, cols] = t.dimensions.split("x").map(Number);
    const cells = rows * cols - t.positions_disabled.length;
    const badPos = t.bingo_values.some((v) => v.positions.some((p) => p < 0 || p >= rows * cols));
    const longBallot = t.bingo_values.filter((v) => v.ballot_type === "default" && v.ballot_value.length > 3).length;
    console.log(
      `${err ? "INVÁLIDA" : "ok"}  ${t.name}: ${t.bingo_values.length} valores para ${cells} casillas` +
        `${badPos ? ", POSICIONES FUERA DE RANGO" : ""}${longBallot ? `, ${longBallot} balotas > 3 caracteres` : ""}` +
        `${err ? ` — ${err.message}` : ""}`
    );
  }
  for (const f of FIGURES) {
    const err = await new BingoFigure(f).validate().catch((e) => e);
    console.log(`${err ? "INVÁLIDA" : "ok"}  ${f.title}: [${f.index_to_validate.join(",")}]`);
  }
}

async function main() {
  if (process.argv.includes("--dry")) return dryRun();
  if (process.argv[2] === "--figures") return figuresOnly(process.argv[3]);
  const email = process.argv[2];
  if (!email) {
    console.log("Uso: node scripts/seed-catalog.js <correo-del-organizador> | --figures [formato] | --dry");
    process.exit(1);
  }
  const user = await auth.getUserByEmail(email);
  if (user.providerData.length === 0) throw new Error(`${email} no es una cuenta de organizador.`);

  await mongoose.connect(process.env.DB_URI);
  try {
    console.log(`Plantillas (dueño ${email}, en el catálogo):`);
    for (const t of TEMPLATES) {
      const doc = { ...t, creator_id: user.uid, is_public: true, is_template: true, updated_at: new Date() };
      const existing = await BingoTemplate.findOne({ name: t.name, creator_id: user.uid });
      if (existing) {
        existing.set(doc);
        await existing.save();
        console.log(`  actualizada  ${existing._id}  ${t.name} (${t.bingo_values.length} valores)`);
      } else {
        const created = await BingoTemplate.create(doc);
        console.log(`  creada       ${created._id}  ${t.name} (${t.bingo_values.length} valores)`);
      }
    }

    await seedFigures(FIGURES);
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((err) => {
  console.error("Error:", err.message);
  process.exit(1);
});
