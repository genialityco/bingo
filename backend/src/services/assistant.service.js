// Asistente de IA (Gemini) que ayuda a organizadores poco técnicos a crear y
// configurar un bingo conversando.
//
// No guarda nada: recibe un borrador del bingo (lo que hay en el editor), deja que
// el modelo lo modifique con herramientas que aplican las mismas reglas del editor
// y devuelve solo lo que cambió. El organizador revisa y guarda desde el editor.
import { GoogleGenAI } from "@google/genai";
import BingoFigure from "../models/bingoFigure";

const MODEL = process.env.GEMINI_MODEL || "gemini-4-hydrogen";
// Si el modelo principal está saturado al empezar, la conversación sigue con el
// siguiente de esta lista (separada por comas; vacía = sin respaldo).
const FALLBACK_MODELS = (process.env.GEMINI_FALLBACK_MODELS ?? "gemini-3.8-flash,gemini-3.5-flash-lite")
  .split(",")
  .map((m) => m.trim())
  .filter((m) => m && m !== MODEL);
// Errores de saturación o temporales de Gemini.
const BUSY = [429, 500, 502, 503, 504, 529];
const MAX_TOOL_ROUNDS = 8;
const MAX_BALLOTS = 500;
const MAX_TEXT = 40;
const SIZES = ["3x3", "4x4", "5x5"];
const STYLE_PRESETS = ["kinemo", "classic", "grunge", "neon", "street", "retro"];
// Balotas que se recomiendan según el tamaño del cartón (igual que el editor).
const DEFAULT_BALLOTS = { 3: 40, 4: 55, 5: 70 };

let client = null;
export const assistantEnabled = () => Boolean(process.env.GEMINI_API_KEY);
// Reintentos del SDK ante saturación (429/503…): 2 intentos por modelo con poca espera;
// si sigue saturado se pasa al siguiente modelo de FALLBACK_MODELS.
const ai = () =>
  (client ||= new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: { timeout: 45000, retryOptions: { attempts: 2, initialDelay: 1, maxDelay: 3 } },
  }));

// ---------- Reglas del cartón (mismas que frontend/src/pages/customizeBingoView/editorUtils.js) ----------

const sideOf = (dimensions) => parseInt(dimensions?.[0], 10) || 5;

// Columna de una balota con letra (B7 -> 0, O70 -> 4), o -1.
const ballotColumn = (v) => {
  const m = /^([BINGO])\s*-?\s*\d+$/i.exec(String(v.ballot ?? "").trim());
  return m ? "BINGO".indexOf(m[1].toUpperCase()) : -1;
};

const isStandard = (v) =>
  v.card_type === "default" &&
  v.ballot_type === "default" &&
  /^\d+$/.test(String(v.card)) &&
  String(v.ballot).replace(/^[BINGO]\s*-?\s*/i, "") === String(v.card);

const letterPositions = (v, side, free) => {
  const col = ballotColumn(v);
  if (col < 0 || col >= side) return [];
  return Array.from({ length: side }, (_, row) => row * side + col).filter((p) => !free.includes(p));
};

// Balotas del 1 al `amount`. "bingo": por columnas, con su letra (B1, I16…).
const buildBallots = (kind, amount, side, free) => {
  const base = Math.floor(amount / side);
  const extra = amount % side;
  const columnOf = (n) => {
    const inBig = extra * (base + 1);
    return n <= inBig ? Math.floor((n - 1) / (base + 1)) : extra + Math.floor((n - 1 - inBig) / base);
  };
  return Array.from({ length: amount }, (_, i) => {
    const value = String(i + 1);
    const ballot = kind === "bingo" ? `${"BINGO"[columnOf(i + 1)]}${value}` : value;
    const v = { card: value, card_type: "default", ballot, ballot_type: "default" };
    return { ...v, positions: kind === "bingo" ? letterPositions(v, side, free) : [] };
  });
};

const playableCells = (s) => sideOf(s.dimensions) ** 2 - s.free_cells.length;

// ---------- Borrador ----------

const clean = (text, max = MAX_TEXT) => String(text ?? "").replace(/\s+/g, " ").trim().slice(0, max);

// Normaliza el borrador que envía el editor (no se confía en su forma).
export const normalizeDraft = (raw = {}) => {
  const dimensions = SIZES.includes(raw.dimensions) ? raw.dimensions : "5x5";
  const cells = sideOf(dimensions) ** 2;
  const values = Array.isArray(raw.values) ? raw.values.slice(0, MAX_BALLOTS) : [];
  return {
    isTemplate: !!raw.isTemplate,
    name: clean(raw.name, 80),
    dimensions,
    free_cells: [...new Set((raw.free_cells || []).map(Number))].filter((p) => Number.isInteger(p) && p >= 0 && p < cells),
    values: values.map((v, i) => ({
      ref: Number.isInteger(v.ref) ? v.ref : i,
      card: v.card_type === "image" ? "[imagen]" : clean(v.card, 200),
      card_type: ["default", "text", "image"].includes(v.card_type) ? v.card_type : "default",
      ballot: v.ballot_type === "image" ? "[imagen]" : clean(v.ballot, 200),
      ballot_type: ["default", "text", "image"].includes(v.ballot_type) ? v.ballot_type : "default",
      positions: (v.positions || []).map(Number).filter((p) => Number.isInteger(p) && p >= 0 && p < cells),
    })),
    style_preset: STYLE_PRESETS.includes(raw.style_preset) ? raw.style_preset : null,
    background_color: /^#[0-9a-f]{6}$/i.test(raw.background_color || "") ? raw.background_color : null,
    free_cell_text: clean(raw.free_cell_text),
    figure: raw.figure?.id ? { id: String(raw.figure.id), title: clean(raw.figure.title, 80) } : null,
  };
};

// Resumen del borrador para el modelo (sin las 75 balotas una por una).
export const describe = (s) => {
  const side = sideOf(s.dimensions);
  const standard = s.values.filter(isStandard);
  const custom = s.values.filter((v) => !isStandard(v));
  const lettered = standard.filter((v) => ballotColumn(v) >= 0).length;
  return {
    tipo: s.isTemplate ? "plantilla" : "bingo",
    nombre: s.name || "(sin nombre)",
    tamano: s.dimensions,
    casillas_libres: s.free_cells,
    casillas_con_valor_por_carton: playableCells(s),
    balotas_total: s.values.length,
    balotas_numericas: standard.length
      ? `${standard.length} (${lettered ? "con letra B-I-N-G-O por columna" : "solo número"}, del ${Math.min(...standard.map((v) => +v.card))} al ${Math.max(...standard.map((v) => +v.card))})`
      : 0,
    balotas_personalizadas: custom.slice(0, 60).map((v) =>
      v.card === v.ballot ? v.card : `${v.ballot} -> ${v.card}`
    ),
    balotas_personalizadas_total: custom.length,
    estilo: s.style_preset || "sin cambiar",
    color_de_fondo: s.background_color || "sin cambiar",
    texto_casilla_libre: s.free_cell_text || "(vacío)",
    figura_para_ganar: s.isTemplate ? "no aplica a plantillas" : s.figure?.title || "ninguna (nadie podría ganar)",
    lado_del_carton: side,
  };
};

// ---------- Herramientas ----------

const obj = (properties, required = Object.keys(properties)) => ({
  type: "object",
  properties,
  required,
  additionalProperties: false,
});

const TOOLS = [
  {
    name: "set_name",
    description: "Cambia el nombre del bingo (lo ven los jugadores al entrar).",
    parametersJsonSchema: obj({ name: { type: "string", description: "Nombre, máximo 80 caracteres." } }),
  },
  {
    name: "set_card_size",
    description:
      "Cambia el tamaño del cartón. 5x5 es el bingo clásico; 4x4 y 3x3 son partidas más cortas. Borra las casillas libres (vuelve a crearlas después si hacen falta). Las balotas con letra conservan su columna.",
    parametersJsonSchema: obj({ size: { type: "string", enum: SIZES } }),
  },
  {
    name: "set_free_cells",
    description:
      "Define las casillas libres (no llevan valor y cuentan como marcadas). Se numeran de 0 a lado*lado-1 por filas, de izquierda a derecha. La del centro de un 5x5 es la 12; en 3x3 es la 4. Lista vacía = sin casillas libres.",
    parametersJsonSchema: obj({ cells: { type: "array", items: { type: "integer" } } }),
  },
  {
    name: "set_number_ballots",
    description:
      "Reemplaza las balotas numéricas por las del 1 al `amount`, conservando las personalizadas (texto o imagen). kind 'bingo' = bingo tradicional: cada balota lleva la letra de su columna (B1-B15, I16-I30, N31-N45, G46-G60, O61-O75 con 75 en 5x5) y su número solo sale en esa columna. kind 'numbers' = solo el número, en cualquier casilla. amount 0 quita las numéricas.",
    parametersJsonSchema: obj({
      kind: { type: "string", enum: ["bingo", "numbers"] },
      amount: { type: "integer", description: `De 0 a ${MAX_BALLOTS}. En 'bingo' al menos lado*lado.` },
    }),
  },
  {
    name: "set_text_ballots",
    description:
      "Agrega o reemplaza balotas de texto (nombres, productos, palabras, preguntas). `card` es lo que aparece en la casilla del cartón y `ballot` lo que se canta en la balota (si se omite, es igual a `card`; úsalo para pista -> respuesta). Textos cortos: máximo 40 caracteres, mejor menos de 15. mode 'replace' quita antes TODAS las balotas personalizadas (no las numéricas); 'add' las suma.",
    parametersJsonSchema: obj(
      {
        mode: { type: "string", enum: ["replace", "add"] },
        items: {
          type: "array",
          items: obj({ card: { type: "string" }, ballot: { type: "string" } }, ["card"]),
        },
      },
      ["mode", "items"]
    ),
  },
  {
    name: "remove_ballots",
    description: "Quita balotas: 'all' todas, 'numbers' solo las numéricas, 'custom' solo las de texto o imagen.",
    parametersJsonSchema: obj({ which: { type: "string", enum: ["all", "numbers", "custom"] } }),
  },
  {
    name: "set_style",
    description:
      "Aplica un estilo predefinido al cartón: kinemo (marca Kinemo: azul noche y naranja), classic (limpio, sin fila de letras), grunge (oscuro, fila B-I-N-G-O), neon (fiesta nocturna, brillos), street (urbano, colorido), retro (cálido, vintage). Opcionalmente cambia el color de fondo del cartón (hex #rrggbb) después del estilo.",
    parametersJsonSchema: obj(
      {
        preset: { type: "string", enum: STYLE_PRESETS },
        background_color: { type: "string", description: "Opcional, formato #rrggbb." },
      },
      ["preset"]
    ),
  },
  {
    name: "set_free_cell_text",
    description: "Texto que se muestra en las casillas libres, p. ej. 'Libre' o el nombre del evento (máximo 40).",
    parametersJsonSchema: obj({ text: { type: "string" } }),
  },
  {
    name: "list_figures",
    description:
      "Lista las figuras para ganar disponibles para el tamaño actual del cartón (id, nombre y casillas). Úsala antes de choose_figure.",
    parametersJsonSchema: obj({}, []),
  },
  {
    name: "choose_figure",
    description: "Elige con qué figura se gana (id de list_figures). Solo para bingos, no plantillas.",
    parametersJsonSchema: obj({ figure_id: { type: "string" } }),
  },
];

const SYSTEM = `Eres el asistente de una app de bingo en línea. Ayudas a organizadores sin experiencia técnica a crear y configurar su bingo conversando, en español, con frases cortas, cálidas y sin tecnicismos.

Cómo trabajas:
- Con las herramientas cambias el borrador del bingo que la persona ve en el editor. Los cambios NO se guardan solos: al final la persona revisa la vista previa y presiona "Guardar". Recuérdalo cuando hagas cambios.
- Si la persona describe lo que quiere, aplica de una vez una configuración completa y razonable en lugar de hacer muchas preguntas. Pregunta solo si falta algo indispensable.
- Un bingo jugable necesita: nombre, al menos tantas balotas como casillas con valor tiene un cartón (mejor bastantes más, para que los cartones salgan distintos) y, si es un bingo, una figura para ganar.
- Bingo tradicional = 5x5, casilla central libre (12), 75 balotas tipo 'bingo' (B1-B15, I16-I30, N31-N45, G46-G60, O61-O75) y estilo con fila de letras.
- Para bingos temáticos (productos, nombres, palabras) usa balotas de texto cortas; inventa contenido apropiado si la persona te da el tema pero no la lista, y dile que puede cambiarlo.
- Partidas cortas o con pocos participantes: 3x3 o 4x4, figura sencilla (línea, cuatro esquinas).
- No puedes subir ni generar imágenes (logos, fondos): explica que se suben en el paso Apariencia.
- No inventes funciones que la app no tiene. Si algo no se puede, dilo.
- Al terminar, resume en pocas líneas lo que cambiaste y el siguiente paso.
- Escribe texto simple, sin Markdown: nada de asteriscos, # ni tablas. Para listas usa líneas que empiecen con "- ".

Cada mensaje de la persona llega con el estado actual del borrador en JSON.`;

// Ejecuta una herramienta sobre el borrador `s`. Devuelve el resultado para el modelo.
export const runTool = async (s, name, args, ctx) => {
  const side = sideOf(s.dimensions);
  const changed = (...fields) => fields.forEach((f) => ctx.changed.add(f));

  switch (name) {
    case "set_name": {
      const value = clean(args.name, 80);
      if (!value) return { error: "El nombre no puede estar vacío." };
      s.name = value;
      changed("name");
      return { ok: true, nombre: value };
    }
    case "set_card_size": {
      if (!SIZES.includes(args.size)) return { error: `Tamaño inválido. Usa ${SIZES.join(", ")}.` };
      s.dimensions = args.size;
      s.free_cells = [];
      const newSide = sideOf(args.size);
      s.values = s.values.map((v) => ({ ...v, positions: isStandard(v) ? letterPositions(v, newSide, []) : [] }));
      if (s.figure) {
        s.figure = null;
        changed("figure");
      }
      changed("dimensions", "free_cells", "values");
      return { ok: true, tamano: args.size, aviso: "Se borraron las casillas libres y la figura (elige una del nuevo tamaño)." };
    }
    case "set_free_cells": {
      const cells = [...new Set((args.cells || []).map(Number))].filter((p) => Number.isInteger(p) && p >= 0 && p < side * side);
      s.free_cells = cells;
      s.values = s.values.map((v) =>
        isStandard(v) && ballotColumn(v) >= 0 && v.positions.length
          ? { ...v, positions: letterPositions(v, side, cells) }
          : { ...v, positions: v.positions.filter((p) => !cells.includes(p)) }
      );
      changed("free_cells", "values");
      return { ok: true, casillas_libres: cells, casillas_con_valor_por_carton: playableCells(s) };
    }
    case "set_number_ballots": {
      const amount = Number(args.amount);
      const min = args.kind === "bingo" ? side * side : 1;
      if (!Number.isInteger(amount) || (amount !== 0 && (amount < min || amount > MAX_BALLOTS))) {
        return { error: `La cantidad debe ser 0 o estar entre ${min} y ${MAX_BALLOTS}.` };
      }
      const custom = s.values.filter((v) => !isStandard(v));
      s.values = [...buildBallots(args.kind, amount, side, s.free_cells), ...custom];
      changed("values");
      return { ok: true, balotas_total: s.values.length, recomendadas_para_este_tamano: DEFAULT_BALLOTS[side] };
    }
    case "set_text_ballots": {
      const items = (args.items || [])
        .map((it) => ({ card: clean(it.card), ballot: clean(it.ballot || it.card) }))
        .filter((it) => it.card);
      if (!items.length) return { error: "No llegó ningún texto." };
      const keep = args.mode === "replace" ? s.values.filter(isStandard) : s.values;
      const seen = new Set(keep.map((v) => v.card.toLowerCase()));
      const added = items.filter((it) => !seen.has(it.card.toLowerCase()) && seen.add(it.card.toLowerCase()));
      s.values = [
        ...keep,
        ...added.map((it) => ({ card: it.card, card_type: "text", ballot: it.ballot, ballot_type: "text", positions: [] })),
      ].slice(0, MAX_BALLOTS);
      changed("values");
      return {
        ok: true,
        agregadas: added.length,
        repetidas_omitidas: items.length - added.length,
        balotas_total: s.values.length,
        casillas_con_valor_por_carton: playableCells(s),
      };
    }
    case "remove_ballots": {
      const before = s.values.length;
      s.values = args.which === "all" ? [] : s.values.filter((v) => (args.which === "numbers" ? !isStandard(v) : isStandard(v)));
      changed("values");
      return { ok: true, quitadas: before - s.values.length, balotas_total: s.values.length };
    }
    case "set_style": {
      if (!STYLE_PRESETS.includes(args.preset)) return { error: "Estilo inválido." };
      s.style_preset = args.preset;
      changed("style_preset");
      if (args.background_color) {
        if (!/^#[0-9a-f]{6}$/i.test(args.background_color)) return { ok: true, aviso: "Color ignorado: usa #rrggbb." };
        s.background_color = args.background_color;
        changed("background_color");
      }
      return { ok: true };
    }
    case "set_free_cell_text": {
      s.free_cell_text = clean(args.text);
      changed("free_cell_text");
      return { ok: true, aviso: s.free_cells.length ? undefined : "El cartón no tiene casillas libres: el texto no se verá." };
    }
    case "list_figures": {
      if (s.isTemplate) return { error: "Las plantillas no llevan figura." };
      const figures = await BingoFigure.find(
        { format: s.dimensions, $or: [{ creator_id: null }, { creator_id: ctx.uid }] },
        { title: 1, index_to_validate: 1 }
      ).lean();
      ctx.figures = new Map(figures.map((f) => [String(f._id), f]));
      return { figuras: figures.map((f) => ({ id: String(f._id), nombre: f.title, casillas: f.index_to_validate.length })) };
    }
    case "choose_figure": {
      if (s.isTemplate) return { error: "Las plantillas no llevan figura." };
      const figure =
        ctx.figures?.get(String(args.figure_id)) ||
        (await BingoFigure.findOne({
          _id: String(args.figure_id).match(/^[0-9a-f]{24}$/i) ? args.figure_id : null,
          format: s.dimensions,
          $or: [{ creator_id: null }, { creator_id: ctx.uid }],
        }).lean());
      if (!figure) return { error: "No existe esa figura para este tamaño. Usa list_figures." };
      s.figure = { id: String(figure._id), title: figure.title };
      changed("figure");
      return { ok: true, figura: figure.title };
    }
    default:
      return { error: `Herramienta desconocida: ${name}` };
  }
};

// Cambios para el editor: solo los campos que tocó el asistente.
// En `values`, las balotas que ya existían van como { ref, positions } (el editor
// conserva su _id e imágenes) y las nuevas con todos sus campos.
export const buildPatch = (s, changed) => {
  const patch = {};
  if (changed.has("name")) patch.name = s.name;
  if (changed.has("dimensions")) patch.dimensions = s.dimensions;
  if (changed.has("free_cells")) patch.free_cells = s.free_cells;
  if (changed.has("values")) {
    patch.values = s.values.map((v) =>
      v.ref !== undefined
        ? { ref: v.ref, positions: v.positions }
        : {
            carton_value: v.card,
            carton_type: v.card_type,
            ballot_value: v.ballot,
            ballot_type: v.ballot_type,
            positions: v.positions,
          }
    );
  }
  if (changed.has("style_preset")) patch.style_preset = s.style_preset;
  if (changed.has("background_color")) patch.background_color = s.background_color;
  if (changed.has("free_cell_text")) patch.free_cell_text = s.free_cell_text;
  if (changed.has("figure")) patch.figure_id = s.figure?.id || null;
  return patch;
};

// Textos de lo que cambió, para mostrarlos en el chat.
const CHANGE_LABELS = {
  name: "Nombre",
  dimensions: "Tamaño del cartón",
  free_cells: "Casillas libres",
  values: "Balotas",
  style_preset: "Estilo",
  background_color: "Color de fondo",
  free_cell_text: "Texto de la casilla libre",
  figure: "Figura para ganar",
};

// Llama a Gemini; si el modelo está saturado pasa al siguiente de `fallbacks`
// (solo al empezar: después la conversación ya tiene turnos de ese modelo).
const generate = async (model, contents, config, fallbacks) => {
  for (;;) {
    try {
      return { model, response: await ai().models.generateContent({ model, contents, config }) };
    } catch (error) {
      if (!BUSY.includes(error?.status) || !fallbacks.length) throw error;
      const next = fallbacks.shift();
      console.warn(`Asistente: ${model} saturado (${error.status}), se usa ${next}.`);
      model = next;
    }
  }
};

// history: [{ role: "user" | "model", text }] de turnos anteriores (solo texto).
export async function chat({ uid, message, history = [], draft }) {
  const state = normalizeDraft(draft);
  const ctx = { uid, changed: new Set(), figures: null };

  const contents = history
    .filter((m) => (m.role === "user" || m.role === "model") && typeof m.text === "string" && m.text.trim())
    .slice(-20)
    .map((m) => ({ role: m.role, parts: [{ text: m.text.slice(0, 4000) }] }));
  contents.push({
    role: "user",
    parts: [{ text: `${message}\n\n[Estado actual del borrador]\n${JSON.stringify(describe(state))}` }],
  });

  const config = { systemInstruction: SYSTEM, tools: [{ functionDeclarations: TOOLS }] };
  let reply = "";
  const models = [MODEL, ...FALLBACK_MODELS];
  let model = models.shift();
  for (let round = 0; round <= MAX_TOOL_ROUNDS; round++) {
    let response;
    try {
      response = await generate(model, contents, config, round === 0 ? models : []);
    } catch (error) {
      // A mitad de camino: se entregan los cambios ya hechos en lugar de perderlos.
      if (!BUSY.includes(error?.status) || !ctx.changed.size) throw error;
      reply =
        "Alcancé a hacer algunos cambios, pero el asistente está muy ocupado en este momento. Revisa la vista previa y pídeme lo que falte en un ratico.";
      break;
    }
    model = response.model;
    response = response.response;
    const calls = response.functionCalls || [];
    if (!calls.length || round === MAX_TOOL_ROUNDS) {
      reply = response.text || "";
      break;
    }
    // El turno del modelo va completo (conserva las firmas de razonamiento).
    contents.push(response.candidates[0].content);
    const parts = [];
    for (const call of calls) {
      let result;
      try {
        result = await runTool(state, call.name, call.args || {}, ctx);
      } catch (error) {
        console.error("Error en herramienta del asistente:", call.name, error);
        result = { error: "No se pudo aplicar ese cambio." };
      }
      if (!result.error) result.estado = describe(state);
      parts.push({ functionResponse: { name: call.name, id: call.id, response: { result } } });
    }
    contents.push({ role: "user", parts });
  }

  return {
    reply: reply.trim() || "Listo. Revisa la vista previa y presiona «Guardar» si te gusta.",
    patch: buildPatch(state, ctx.changed),
    changes: [...ctx.changed].map((f) => CHANGE_LABELS[f]),
  };
}
