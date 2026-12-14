import BingoRoundService from "../services/bingoRound.service";
import sendResponse from "../utils/sendResponse";
const { Types } = require("mongoose");

// Histórico de partidas de un bingo (solo su dueño; ver routes/bingo.js).
const reply = (load) => async (req, res) => {
  try {
    if (req.params.roundId && !Types.ObjectId.isValid(req.params.roundId)) {
      return sendResponse(res, 404, null, "No encontrado.");
    }
    const data = await load(req.params);
    if (!data) return sendResponse(res, 404, null, "No encontrado.");
    sendResponse(res, 200, data, "OK");
  } catch (error) {
    sendResponse(res, 500, null, error.message);
  }
};

export default {
  list: reply(({ id }) => BingoRoundService.list(id)),
  detail: reply(({ id, roundId }) => BingoRoundService.detail(id, roundId)),
  card: reply(({ id, roundId, code }) => BingoRoundService.card(id, roundId, code)),
};
