import { connect, connection } from "mongoose";
const customEmitter = require("../utils/eventEmitter");
const { invalidateBingo } = require("../utils/bingoCache");
import { config } from "dotenv";

config();

config({ path: `.env.${process.env.NODE_ENV}` });

const { DB_URI } = process.env;

// Campos de un bingo que les importan a los jugadores en tiempo real.
// updated_at cambia cuando el organizador edita la configuración (valores, apariencia…).
// cards_updated_at cambia cuando se reparten cartones nuevos.
const LIVE_FIELDS = ["history_of_ballots", "bingo_figure", "updated_at", "cards_updated_at"];

function touchesLiveFields(change) {
  if (change.operationType !== "update") return true; // replace/insert: documento completo
  const { updatedFields = {}, removedFields = [], truncatedArrays = [] } =
    change.updateDescription || {};
  const paths = [
    ...Object.keys(updatedFields),
    ...removedFields,
    ...truncatedArrays.map((t) => t.field),
  ];
  return paths.some((p) =>
    LIVE_FIELDS.some((f) => p === f || p.startsWith(`${f}.`))
  );
}

function figureChanged(change) {
  if (change.operationType !== "update") return true;
  const { updatedFields = {}, removedFields = [] } = change.updateDescription || {};
  return "bingo_figure" in updatedFields || removedFields.includes("bingo_figure");
}

function configChanged(change) {
  if (change.operationType !== "update") return true;
  return "updated_at" in (change.updateDescription?.updatedFields || {});
}

// Escucha cambios en `bingos` y publica un evento pequeño por bingo.
// Mongo devuelve solo los campos proyectados, no el documento completo.
function watchBingos() {
  const changeStream = connection.collection("bingos").watch(
    [
      { $match: { operationType: { $in: ["insert", "update", "replace", "delete"] } } },
      {
        $project: {
          operationType: 1,
          documentKey: 1,
          updateDescription: 1,
          "fullDocument.history_of_ballots": 1,
          "fullDocument.bingo_figure": 1,
          "fullDocument.updated_at": 1,
          "fullDocument.cards_updated_at": 1,
        },
      },
    ],
    { fullDocument: "updateLookup" }
  );

  changeStream.on("change", (change) => {
    const bingoId = String(change.documentKey._id);
    invalidateBingo(bingoId);

    if (change.operationType === "delete" || !change.fullDocument) return;
    if (!touchesLiveFields(change)) return;

    customEmitter.emit("bingoState", {
      bingoId,
      history_of_ballots: change.fullDocument.history_of_ballots || [],
      bingo_figure: change.fullDocument.bingo_figure
        ? String(change.fullDocument.bingo_figure)
        : null,
      figureChanged: figureChanged(change),
      configChanged: configChanged(change),
      updated_at: change.fullDocument.updated_at || null,
      cards_updated_at: change.fullDocument.cards_updated_at || null,
    });
  });

  // Si el stream se cae (failover de Mongo, red), se reabre en lugar de tumbar el proceso.
  changeStream.on("error", (err) => {
    console.error(`Change stream error, reabriendo en 5s: ${err.message}`);
    changeStream.close().catch(() => {});
    setTimeout(watchBingos, 5000);
  });
}

connect(DB_URI)
  .then(() => {
    console.log(`📡 Established connection to the database`);
    watchBingos();
  })
  .catch((err) => {
    console.error(`MongoDB connection error: ${err}`);
    process.exit(1);
  });
