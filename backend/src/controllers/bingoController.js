import BingoServices from "../services/bingo.service";
import BingoRoundService from "../services/bingoRound.service";
import Bingo from "../models/bingo";
import sendResponse from "../utils/sendResponse";
const customEmitter = require("../utils/eventEmitter");
const { uniqueCode } = require("../utils/codes");
const { Types } = require("mongoose");

// Límites del formulario público de aportes.
const MAX_CARTON_VALUE = 80;
const MAX_BALLOT_VALUE = 300;
const MAX_PUBLIC_VALUES = 500;

class BingoController {
  // POST /bingos - Crea una sala del organizador autenticado.
  // El código de sala lo genera el servidor.
  async createBingo(req, res) {
    try {
      const bingo = await BingoServices.createBingo({
        ...req.body,
        creator_id: req.user.uid,
        bingo_code: await uniqueCode(Bingo, "bingo_code"),
      });
      sendResponse(res, 201, bingo, "Bingo created successfully");
    } catch (error) {
      sendResponse(res, 500, null, error.message);
    }
  }

  // GET /bingos/:id - Obtener una sala por ID
  async getBingoById(req, res) {
    try {
      const bingo = await BingoServices.getBingoById(req.params.id);
      if (!bingo) {
        return sendResponse(res, 404, null, "Bingo not found");
      }
      sendResponse(res, 200, bingo, "Bingo retrieved successfully");
    } catch (error) {
      sendResponse(res, 500, null, error.message);
    }
  }

  // GET /bingos/search - Buscar una sala por un campo específico
  async findBingoByField(req, res) {
    try {
      const { field, value } = req.query;
      // Solo por código de sala: es lo único que conoce un jugador.
      if (field !== "bingo_code" || typeof value !== "string" || !value.trim()) {
        return sendResponse(res, 400, null, "Solo se puede buscar por bingo_code.");
      }
      const bingo = await BingoServices.findBingoByField(field, value.trim());
      if (!bingo) {
        return sendResponse(
          res,
          404,
          null,
          `Bingo not found with ${field}: ${value}`
        );
      }
      sendResponse(res, 200, bingo, "Bingo found successfully");
    } catch (error) {
      sendResponse(res, 500, null, error.message);
    }
  }

  // PUT /bingos/:id/ballots - Añadir balota al historial
  async addBallotToHistory(req, res) {
    try {
      const bingo = await BingoServices.addBallotToHistory(
        req.params.id,
        req.body.ballot
      );
      sendResponse(
        res,
        200,
        bingo,
        "Ballot added to bingo history successfully"
      );
    } catch (error) {
      sendResponse(res, 500, null, error.message);
    }
  }

  // POST /bingos/:id/end - Marcar el fin del juego
  async markGameEnd(req, res) {
    try {
      const bingo = await BingoServices.markGameEnd(
        req.params.id,
        req.body.winners
      );
      sendResponse(res, 200, bingo, "Game ended successfully");
    } catch (error) {
      sendResponse(res, 500, null, error.message);
    }
  }

  // PUT /bingos/:id/capacity - Actualizar la capacidad de la sala
  async updateBingoCapacity(req, res) {
    try {
      const bingo = await BingoServices.updateBingoCapacity(
        req.params.id,
        req.body.capacity
      );
      sendResponse(res, 200, bingo, "Bingo capacity updated successfully");
    } catch (error) {
      sendResponse(res, 500, null, error.message);
    }
  }

  // GET /bingos - Salas del organizador autenticado
  async getAllBingos(req, res) {
    try {
      const bingos = await BingoServices.getAllBingos({ creator_id: req.user.uid });
      sendResponse(res, 200, bingos, "Bingos retrieved successfully");
    } catch (error) {
      sendResponse(res, 500, null, error.message);
    }
  }

  // POST /bingos/:id/addBingoValue - Formulario público para aportar un valor.
  // Solo acepta texto (nombre para el cartón y descripción para la balota),
  // con largo máximo y un tope de valores por sala. No devuelve el bingo, que
  // contiene lo que aportaron los demás.
  async addBingoValue(req, res) {
    try {
      const { carton_value, ballot_value } = req.body || {};
      if (
        typeof carton_value !== "string" || !carton_value.trim() ||
        typeof ballot_value !== "string" || !ballot_value.trim()
      ) {
        return sendResponse(res, 400, null, "Faltan el nombre y la información.");
      }
      if (carton_value.length > MAX_CARTON_VALUE || ballot_value.length > MAX_BALLOT_VALUE) {
        return sendResponse(res, 400, null, "El texto es demasiado largo.");
      }
      if (!Types.ObjectId.isValid(req.params.id)) {
        return sendResponse(res, 404, null, "Bingo not found");
      }
      const bingo = await Bingo.findById(req.params.id, { bingo_values: 1 }).lean();
      if (!bingo) return sendResponse(res, 404, null, "Bingo not found");
      if ((bingo.bingo_values || []).length >= MAX_PUBLIC_VALUES) {
        return sendResponse(res, 400, null, "Este bingo ya no acepta más registros.");
      }

      await BingoServices.addBingoValue(req.params.id, {
        carton_type: "default",
        carton_value: carton_value.trim(),
        ballot_type: "default",
        ballot_value: ballot_value.trim(),
      });
      sendResponse(res, 200, { ok: true }, "Información enviada.");
    } catch (error) {
      sendResponse(res, 500, null, error.message);
    }
  }


  // PUT /bingos/:id - Actualizar una sala
  async updateBingo(req, res) {
    try {
      const bingo = await BingoServices.updateBingo(req.params.id, req.body);
      sendResponse(res, 200, bingo, "Bingo updated successfully");
    } catch (error) {
      sendResponse(res, 500, null, error.message);
    }
  }

  // DELETE /bingos/:id - Eliminar una sala
  async deleteBingo(req, res) {
    try {
      const result = await BingoServices.deleteBingo(req.params.id);
      sendResponse(res, 200, result, "Bingo deleted successfully");
    } catch (error) {
      sendResponse(res, 500, null, error.message);
    }
  }

  // POST /bingos/sangBingo - Un jugador canta bingo.
  // Responde de inmediato (202) y anuncia el resultado por socket a la sala del
  // bingo tras SANG_BINGO_DELAY_MS, para no dejar peticiones HTTP abiertas.
  async sangBingo(req, res) {
    const { markedSquares, id, userId, cardboardCode } = req.body || {};
    if (!id || !Array.isArray(markedSquares)) {
      return sendResponse(res, 400, null, "Faltan datos para validar el bingo.");
    }

    // Un mismo cartón no puede cantar otra vez mientras se valida.
    const claimKey = `${id}:${cardboardCode || userId}`;
    if (pendingClaims.has(claimKey)) {
      return sendResponse(res, 429, null, "Ya estamos validando tu cartón.");
    }

    let bingo;
    try {
      bingo = await BingoServices.getBingoById(id);
    } catch (error) {
      return sendResponse(res, 500, null, error.message);
    }
    if (!bingo) return sendResponse(res, 404, null, "Bingo not found");

    pendingClaims.add(claimKey);
    const bingoId = String(bingo._id);
    // Hora del servidor: decide quién cantó primero aunque canten varios a la vez.
    const claimedAt = Date.now();
    const historyBallots = bingo.history_of_ballots || [];
    const ballotsDrawn = historyBallots.length;
    customEmitter.emit("sangBingo", {
      bingoId,
      userId,
      status: "Validando",
      cardboardCode,
      claimedAt,
      ballotsDrawn,
    });

    // Ganador si cada casilla de la figura está deshabilitada o su balota ya salió.
    // Sin figura configurada nadie puede ganar (antes `[].every` daba true).
    const figure = bingo.bingo_figure?.index_to_validate || [];
    const esGanador =
      figure.length > 0 &&
      figure.every((indiceFigura) => {
        const square = markedSquares[indiceFigura];
        return (
          !!square &&
          (square.value === "Disabled" || historyBallots.includes(square._id))
        );
      });

    // El puesto se fija al recibir el canto, en el orden de llegada al servidor.
    const ranking = esGanador
      ? rankWinner(bingoId, historyBallots, cardboardCode || userId, userId)
      : null;

    sendResponse(res, 202, null, "Validando bingo.");
    BingoRoundService.quietly(() =>
      BingoRoundService.recordClaim(bingo, { playerName: userId, cardboardCode, winner: esGanador })
    );

    setTimeout(() => {
      pendingClaims.delete(claimKey);
      customEmitter.emit("sangBingo", {
        bingoId,
        userId,
        status: esGanador,
        cardboardCode,
        claimedAt,
        ballotsDrawn,
        winnerRank: ranking?.rank ?? null,
        firstWinner: ranking?.first ?? null,
      });
    }, SANG_BINGO_DELAY_MS);
  }
}

const SANG_BINGO_DELAY_MS = 10000;
const pendingClaims = new Set();

// Orden de los ganadores de la partida en curso, en memoria (una sola instancia).
// bingoId -> { first: primera balota de la partida, ranks: Map<cartón, puesto>, firstName }
const winnersByBingo = new Map();

function rankWinner(bingoId, history, cardKey, name) {
  const first = String(history[0] || "");
  let round = winnersByBingo.get(bingoId);
  if (!round || round.first !== first) {
    round = { first, ranks: new Map(), firstName: null };
    winnersByBingo.set(bingoId, round);
  }
  // Un cartón que vuelve a cantar conserva su puesto.
  if (!round.ranks.has(cardKey)) round.ranks.set(cardKey, round.ranks.size + 1);
  if (!round.firstName) round.firstName = name;
  return { rank: round.ranks.get(cardKey), first: round.firstName };
}

// Al reiniciar (historial vacío) empieza otra clasificación.
customEmitter.on("bingoState", ({ bingoId, history_of_ballots }) => {
  if (!history_of_ballots?.length) winnersByBingo.delete(String(bingoId));
});

export default new BingoController();
