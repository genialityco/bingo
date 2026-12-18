// Capa de tiempo real (Socket.IO).
//
// Cada bingo es una sala (`bingo:<id>`): los eventos de un juego solo llegan a
// los jugadores de ese juego. Los clientes envían `joinBingo` al conectarse
// (y al reconectarse) y reciben el estado actual en el ack, sin pedirlo por HTTP.
//
// Eventos servidor -> cliente:
//   ballotsUpdate  { bingoId, history_of_ballots, bingo_figure, figureChanged, configChanged, updated_at, cards_updated_at }
//                  (configChanged: el organizador editó valores, apariencia… hay que volver a pedir el bingo;
//                  cards_updated_at distinto al del jugador: tiene un cartón nuevo, hay que volver a pedirlo)
//   sangBingo      { bingoId, userId, status, cardboardCode, claimedAt, ballotsDrawn, winnerRank, firstWinner }
//                  (claimedAt: hora del servidor al recibir el canto, decide el orden;
//                  winnerRank y firstWinner solo en el resultado de un ganador: 1 = cantó primero)
//   userConnected  { message }  (agrupado, como mucho uno cada JOIN_FLUSH_MS por sala)
//   playersCount   { bingoId, count }  (jugadores conectados; mismo ritmo, solo si hubo entradas o salidas)
//                  El ack de joinBingo también lo trae en `players`.

const { Types } = require("mongoose");
const customEmitter = require("../utils/eventEmitter");
import BingoServices from "../services/bingo.service";

const isProd = process.env.NODE_ENV === "production";
const room = (bingoId) => `bingo:${bingoId}`;

// Varios cambios seguidos del mismo bingo se envían como uno solo.
const STATE_COALESCE_MS = 150;
// Las conexiones se anuncian en lote: si entran 1.000 jugadores no se envían
// 1.000 mensajes a cada uno.
const JOIN_FLUSH_MS = 3000;
const MAX_NAMES_SHOWN = 3;

function joinMessage(names) {
  if (names.length === 1) return `${names[0]} se ha conectado`;
  if (names.length <= MAX_NAMES_SHOWN) {
    return `${names.slice(0, -1).join(", ")} y ${names[names.length - 1]} se han conectado`;
  }
  const rest = names.length - (MAX_NAMES_SHOWN - 1);
  return `${names.slice(0, MAX_NAMES_SHOWN - 1).join(", ")} y ${rest} más se han conectado`;
}

// Jugadores conectados a la sala. Solo cuentan los que se anunciaron (el anfitrión no),
// y una vez cada uno aunque tengan dos pestañas o una conexión vieja sin cerrar.
function countPlayers(io, bingoId) {
  const players = new Set();
  for (const id of io.sockets.adapter.rooms.get(room(bingoId)) || []) {
    const data = io.sockets.sockets.get(id)?.data;
    if (data?.announced) players.add(data.playerId || id);
  }
  return players.size;
}

export function setupRealtime(io) {
  const pendingState = new Map(); // bingoId -> { payload, timer }
  const pendingJoins = new Map(); // bingoId -> [names]
  const changedRooms = new Set(); // bingoIds con entradas o salidas sin avisar

  customEmitter.on("bingoState", (payload) => {
    const pending = pendingState.get(payload.bingoId);
    if (pending) {
      // Conservar figureChanged y configChanged si alguno de los cambios agrupados lo tenía.
      pending.payload = {
        ...payload,
        figureChanged: pending.payload.figureChanged || payload.figureChanged,
        configChanged: pending.payload.configChanged || payload.configChanged,
      };
      return;
    }
    const entry = { payload, timer: null };
    entry.timer = setTimeout(() => {
      pendingState.delete(payload.bingoId);
      io.to(room(payload.bingoId)).emit("ballotsUpdate", entry.payload);
    }, STATE_COALESCE_MS);
    pendingState.set(payload.bingoId, entry);
  });

  customEmitter.on("sangBingo", (data) => {
    if (!isProd) console.log(`sangBingo en ${data.bingoId}:`, data.status);
    io.to(room(data.bingoId)).emit("sangBingo", data);
  });

  setInterval(() => {
    for (const [bingoId, names] of pendingJoins) {
      io.to(room(bingoId)).emit("userConnected", { message: joinMessage(names) });
    }
    pendingJoins.clear();
    for (const bingoId of changedRooms) {
      io.to(room(bingoId)).emit("playersCount", { bingoId, count: countPlayers(io, bingoId) });
    }
    changedRooms.clear();
  }, JOIN_FLUSH_MS).unref();

  io.on("connection", (socket) => {
    socket.on("joinBingo", async (data, ack) => {
      const reply = typeof ack === "function" ? ack : () => {};
      const bingoId = data && String(data.bingoId);
      if (!bingoId || !Types.ObjectId.isValid(bingoId)) {
        return reply({ ok: false, message: "bingoId inválido" });
      }

      for (const r of socket.rooms) {
        if (r.startsWith("bingo:") && r !== room(bingoId)) socket.leave(r);
      }
      socket.join(room(bingoId));
      if (socket.data.announced && socket.data.bingoId !== bingoId) {
        changedRooms.add(socket.data.bingoId).add(bingoId);
      }
      socket.data.bingoId = bingoId;

      try {
        const state = await BingoServices.getBingoState(bingoId);
        if (!state) return reply({ ok: false, message: "Bingo no encontrado" });
        reply({
          ok: true,
          bingoId,
          history_of_ballots: state.history_of_ballots || [],
          bingo_figure: state.bingo_figure ? String(state.bingo_figure) : null,
          updated_at: state.updated_at || null,
          cards_updated_at: state.cards_updated_at || null,
          players: countPlayers(io, bingoId),
        });
      } catch (err) {
        console.error(`joinBingo ${bingoId}:`, err.message);
        reply({ ok: false, message: "Error obteniendo el estado del bingo" });
      }
    });

    // Se anuncia una sola vez por conexión, en el bingo al que se unió.
    socket.on("announcePlayer", (data) => {
      const bingoId = socket.data.bingoId;
      const name = data && typeof data.playerName === "string" ? data.playerName.trim() : "";
      if (!bingoId || !name || socket.data.announced) return;
      socket.data.announced = true;
      if (typeof data.playerId === "string") socket.data.playerId = data.playerId.slice(0, 128);
      changedRooms.add(bingoId);

      const names = pendingJoins.get(bingoId) || [];
      names.push(name.slice(0, 40));
      pendingJoins.set(bingoId, names);
    });

    socket.on("disconnect", () => {
      if (socket.data.announced) changedRooms.add(socket.data.bingoId);
    });

    socket.on("error", (err) => {
      console.error(`Error en el socket ${socket.id}:`, err.message);
    });
  });

  if (!isProd) {
    let last = -1;
    setInterval(() => {
      const size = io.engine.clientsCount;
      if (size !== last) console.log(`Conexiones activas: ${size}`);
      last = size;
    }, 30000).unref();
  }
}
