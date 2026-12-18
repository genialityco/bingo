import { CLAIM } from "./ballUtils";

// Un canto se identifica por su cartón: dos jugadores pueden usar el mismo nombre.
export const claimKey = (claim) => claim.cardboardCode || claim.user;

const toStatus = (status) =>
  status === "Validando" ? CLAIM.VALIDATING : status ? CLAIM.WINNER : CLAIM.NOT_YET;

// Evento `sangBingo` del socket -> canto. claimedAt es la hora del servidor al
// recibirlo (decide quién cantó primero); rank, el puesto del ganador (1 = primero).
export const claimFromEvent = (data) => ({
  user: data.userId,
  status: toStatus(data.status),
  cardboardCode: data.cardboardCode || null,
  claimedAt: data.claimedAt ?? null,
  ballotsDrawn: data.ballotsDrawn ?? null,
  rank: data.winnerRank ?? null,
  firstWinner: data.firstWinner ?? null,
});

// Cantos en el orden en que llegaron al servidor (los guardados sin hora, al final y en su orden).
export const orderClaims = (claims) =>
  claims
    .map((c, i) => ({ c, i }))
    .sort((a, b) => (a.c.claimedAt ?? Infinity) - (b.c.claimedAt ?? Infinity) || a.i - b.i)
    .map(({ c }) => c);

// Ganadores por puesto: el del servidor o, si no viene, el orden de llegada.
export const rankedWinners = (claims) =>
  orderClaims(claims)
    .filter((c) => c.status === CLAIM.WINNER)
    .map((c, i) => ({ ...c, rank: c.rank || i + 1 }))
    .sort((a, b) => a.rank - b.rank);

export const ordinal = (n) => `${n}.º`;

export const formatClock = (ms) => {
  if (ms == null) return "";
  const d = new Date(ms);
  const hms = d.toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
  return `${hms},${Math.floor(d.getMilliseconds() / 100)}`;
};

// Diferencia con el primero: en milisegundos si cantaron casi a la vez.
export const formatGap = (ms) => {
  if (ms == null || ms <= 0) return "";
  return ms < 1000 ? `+${ms} ms` : `+${(ms / 1000).toFixed(1).replace(".", ",")} s`;
};

export const gapFrom = (first, c) =>
  first?.claimedAt != null && c.claimedAt != null ? c.claimedAt - first.claimedAt : null;

export const claimMeta = (c) =>
  [c.claimedAt != null && `Cantó a las ${formatClock(c.claimedAt)}`, c.ballotsDrawn != null && `con ${c.ballotsDrawn} balotas`]
    .filter(Boolean)
    .join(" · ");
