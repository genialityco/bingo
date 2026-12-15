import BingoCardboardService from "../services/bingoCardboard.service";
import BingoCardboard from "../models/bingoCardboard";
import Bingo from "../models/bingo";
import sendResponse from "../utils/sendResponse";
const { Types } = require("mongoose");
const { uniqueCode } = require("../utils/codes");
const { layoutKey, fitsLayout, generateCard } = require("../utils/cardLayout");

const SEARCH_FIELDS = ["userId", "bingoId", "cardboard_code"];

async function ownsBingo(uid, bingoId) {
  if (!bingoId || !Types.ObjectId.isValid(String(bingoId))) return false;
  return !!(await Bingo.exists({ _id: bingoId, creator_id: uid }));
}

// El jugador dueño del cartón o el organizador dueño de la sala.
async function canRead(user, cardboard) {
  return cardboard.userId === user.uid || (await ownsBingo(user.uid, cardboard.bingoId));
}

async function loadCardboard(req, res) {
  if (!Types.ObjectId.isValid(req.params.id)) {
    sendResponse(res, 404, null, "Cardboard not found");
    return null;
  }
  const cardboard = await BingoCardboard.findById(req.params.id).lean();
  if (!cardboard) sendResponse(res, 404, null, "Cardboard not found");
  return cardboard;
}

class BingoCardboardController {
  // POST /cardboard - El cartón queda a nombre del usuario autenticado.
  async createCardboard(req, res) {
    try {
      // Si el bingo cambió mientras el jugador elegía cartón, se le da uno que sirva.
      const bingo = Types.ObjectId.isValid(String(req.body.bingoId))
        ? await Bingo.findById(req.body.bingoId, { dimensions: 1, positions_disabled: 1, bingo_values: 1 }).lean()
        : null;
      const layout = bingo && {
        layout_key: layoutKey(bingo),
        ...(!fitsLayout(req.body.game_card_values, bingo) && { game_card_values: generateCard(bingo) }),
      };
      const cardboard = await BingoCardboardService.createCardboard({
        ...req.body,
        ...layout,
        userId: req.user.uid,
        cardboard_code: await uniqueCode(BingoCardboard, "cardboard_code"),
      });
      sendResponse(res, 201, cardboard, "Cardboard created successfully");
    } catch (error) {
      sendResponse(res, 400, null, error.message);
    }
  }

  async getCardboard(req, res) {
    try {
      const cardboard = await loadCardboard(req, res);
      if (!cardboard) return;
      if (!(await canRead(req.user, cardboard))) {
        return sendResponse(res, 403, null, "No tienes permiso sobre este cartón.");
      }
      sendResponse(res, 200, cardboard, "Cardboard retrieved successfully");
    } catch (error) {
      sendResponse(res, 500, null, error.message);
    }
  }

  // GET /cardboard/search?userId=&bingoId=&cardboard_code=
  // - userId solo puede ser el propio.
  // - Por cardboard_code: lo usa el anfitrión para verificar un ganador.
  // - Solo bingoId: únicamente el dueño de la sala.
  async findCardboardByField(req, res) {
    try {
      const query = {};
      for (const key of SEARCH_FIELDS) {
        const value = req.query[key];
        if (value === undefined) continue;
        // Evita inyección de operadores (?userId[$ne]=x llega como objeto).
        if (typeof value !== "string" || !value) {
          return sendResponse(res, 400, null, `Parámetro inválido: ${key}`);
        }
        query[key] = value;
      }
      if (Object.keys(query).length === 0) {
        return sendResponse(res, 400, null, "Missing query parameters.");
      }
      if (query.bingoId && !Types.ObjectId.isValid(query.bingoId)) {
        return sendResponse(res, 400, null, "bingoId inválido");
      }

      const ownQuery = query.userId === req.user.uid;
      if (query.userId && !ownQuery) {
        return sendResponse(res, 403, null, "Solo puedes consultar tus propios cartones.");
      }
      if (!ownQuery && !query.cardboard_code && !(await ownsBingo(req.user.uid, query.bingoId))) {
        return sendResponse(res, 403, null, "No tienes permiso sobre esta sala.");
      }

      const cardboards = await BingoCardboardService.findCardboardByField(query);
      if (cardboards.length === 0) {
        return sendResponse(res, 404, null, "No cardboards found with the provided criteria");
      }
      sendResponse(res, 200, cardboards, "Cardboards found successfully");
    } catch (error) {
      sendResponse(res, 500, null, error.message);
    }
  }

  // POST /cardboard/claim { cardboard_code } - Recupera un cartón en otro
  // dispositivo: conocer el código equivale a tener el cartón.
  async claimCardboard(req, res) {
    try {
      const code = req.body?.cardboard_code;
      if (typeof code !== "string" || !code.trim()) {
        return sendResponse(res, 400, null, "Falta el código del cartón.");
      }
      const cardboard = await BingoCardboard.findOneAndUpdate(
        { cardboard_code: { $in: [code.trim(), code.trim().toUpperCase()] } },
        { userId: req.user.uid, updated_at: new Date() },
        { returnDocument: "after" }
      ).lean();
      if (!cardboard) return sendResponse(res, 404, null, "Cartón no encontrado.");
      sendResponse(res, 200, cardboard, "Cartón recuperado.");
    } catch (error) {
      sendResponse(res, 500, null, error.message);
    }
  }

  // PUT /cardboard/:id - Solo el jugador dueño del cartón.
  async updateCardboard(req, res) {
    try {
      const cardboard = await loadCardboard(req, res);
      if (!cardboard) return;
      if (cardboard.userId !== req.user.uid) {
        return sendResponse(res, 403, null, "No tienes permiso sobre este cartón.");
      }
      const { card_version, ...changes } = req.body || {};
      const version = card_version === undefined ? undefined : Number(card_version) || 0;
      const updatedCardboard = await BingoCardboardService.updateCardboard(
        req.params.id,
        { ...changes, updated_at: new Date() },
        version
      );
      if (!updatedCardboard) {
        return sendResponse(res, 409, null, "El anfitrión cambió el juego y este cartón se reemplazó.");
      }
      sendResponse(res, 200, updatedCardboard, "Cardboard updated successfully");
    } catch (error) {
      sendResponse(res, 500, null, error.message);
    }
  }

  // DELETE /cardboard/:id - El jugador dueño o el organizador de la sala.
  async deleteCardboard(req, res) {
    try {
      const cardboard = await loadCardboard(req, res);
      if (!cardboard) return;
      if (!(await canRead(req.user, cardboard))) {
        return sendResponse(res, 403, null, "No tienes permiso sobre este cartón.");
      }
      await BingoCardboardService.deleteCardboard(req.params.id);
      sendResponse(res, 204, null, "Cardboard deleted successfully");
    } catch (error) {
      sendResponse(res, 500, null, error.message);
    }
  }
}

export default new BingoCardboardController();
