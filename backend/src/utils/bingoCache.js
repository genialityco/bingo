// Caché en memoria de lecturas de bingos.
// Cuando cientos de jugadores entran a la vez, todos piden el mismo bingo:
// así se hace una sola consulta a Mongo en lugar de una por jugador.
// Se invalida desde el change stream de `config/db.js`, así que cada
// instancia del backend mantiene su caché coherente sin coordinarse con las demás.

const TTL_MS = 30 * 1000;
const entries = new Map(); // key -> { promise, bingoId, expires }

function getCached(key, loader) {
  const now = Date.now();
  const hit = entries.get(key);
  if (hit && hit.expires > now) return hit.promise;

  const entry = { promise: null, bingoId: null, expires: now + TTL_MS };
  entry.promise = Promise.resolve()
    .then(loader)
    .then((value) => {
      if (value == null) {
        // No cachear "no encontrado": el bingo puede crearse justo después.
        entries.delete(key);
      } else {
        entry.bingoId = String(value._id);
      }
      return value;
    })
    .catch((err) => {
      entries.delete(key);
      throw err;
    });

  entries.set(key, entry);
  return entry.promise;
}

function invalidateBingo(bingoId) {
  const id = String(bingoId);
  for (const [key, entry] of entries) {
    if (entry.bingoId === id || key.endsWith(`:${id}`)) entries.delete(key);
  }
}

// Evita que la caché crezca sin límite con bingos que ya nadie consulta.
setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of entries) {
    if (entry.expires <= now) entries.delete(key);
  }
}, 60 * 1000).unref();

module.exports = { getCached, invalidateBingo };
