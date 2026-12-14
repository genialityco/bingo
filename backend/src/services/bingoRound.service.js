import Bingo from "../models/bingo";
import BingoCardboard from "../models/bingoCardboard";
import { BingoRound, BingoClaim, BingoRoundCard } from "../models/bingoRound";
const { syncCard } = require("../utils/cardValues");

const BATCH = 500;
const DUPLICATE_KEY = 11000;

const toBallot = (values, id, drawnAt) => {
  const v = (values || []).find((x) => String(x._id) === String(id));
  return { value_id: String(id), value: v?.ballot_value ?? "", type: v?.ballot_type ?? "text", drawn_at: drawnAt };
};

// Histórico de partidas. Los registros no deben interrumpir el juego: quien los
// llama desde una partida usa `quietly`.
class BingoRoundService {
  async quietly(task) {
    try {
      return await task();
    } catch (error) {
      console.error("Histórico del bingo:", error.message);
      return null;
    }
  }

  // Crea la partida en curso con las balotas que ya salieron. `lastDrawnAt` es
  // la hora de la última; de las anteriores no se conoce.
  async _open(bingo, lastDrawnAt) {
    const ids = bingo.history_of_ballots || [];
    const last = await BingoRound.findOne({ bingoId: bingo._id }, { number: 1 }).sort({ number: -1 }).lean();
    return BingoRound.create({
      bingoId: bingo._id,
      number: (last?.number || 0) + 1,
      ballots: ids.map((id, i) => toBallot(bingo.bingo_values, id, i === ids.length - 1 ? lastDrawnAt : null)),
    });
  }

  // bingo: documento ya guardado, con la balota nueva al final del historial.
  async recordBallot(bingo, ballotId) {
    const ballot = toBallot(bingo.bingo_values, ballotId, new Date());
    const push = () =>
      BingoRound.updateOne({ bingoId: bingo._id, open: true }, { $push: { ballots: ballot } });
    if ((await push()).matchedCount) return;
    try {
      await this._open(bingo, ballot.drawn_at);
    } catch (error) {
      if (error.code !== DUPLICATE_KEY) throw error;
      await push(); // otra petición la abrió a la vez
    }
  }

  async recordClaim(bingo, { playerName, cardboardCode, winner }) {
    const drawn = (bingo.history_of_ballots || []).length;
    if (!drawn) return; // sin balotas no hay partida
    const open = () => BingoRound.findOne({ bingoId: bingo._id, open: true }, { _id: 1 }).lean();
    let round = await open();
    if (!round) {
      try {
        round = await this._open(bingo, null);
      } catch (error) {
        if (error.code !== DUPLICATE_KEY) throw error;
        round = await open();
      }
    }
    const figure = bingo.bingo_figure;
    await BingoClaim.create({
      bingoId: bingo._id,
      roundId: round._id,
      playerName: String(playerName || "Sin nombre").slice(0, 80),
      cardboard_code: cardboardCode ? String(cardboardCode).slice(0, 32) : null,
      winner,
      ballots_drawn: drawn,
      figure: figure && {
        title: figure.title,
        image: figure.image,
        index_to_validate: figure.index_to_validate,
      },
    });
  }

  // Cierra la partida en curso y guarda una copia de los cartones. Debe llamarse
  // ANTES de reiniciar el bingo: al reiniciar, los jugadores borran sus marcas.
  async close(bingoId) {
    const round = await BingoRound.findOne({ bingoId, open: true }, { _id: 1 }).lean();
    if (!round) return;
    const bingo = await Bingo.findById(bingoId, { bingo_values: 1 }).lean();

    let ops = [];
    const flush = async () => {
      if (ops.length) await BingoRoundCard.bulkWrite(ops, { ordered: false });
      ops = [];
    };
    for await (const card of BingoCardboard.find({ bingoId }).lean().cursor()) {
      ops.push({
        updateOne: {
          filter: { roundId: round._id, cardboard_code: card.cardboard_code },
          update: {
            $set: {
              bingoId,
              playerName: card.playerName,
              cells: syncCard(card.game_card_values, bingo?.bingo_values),
            },
          },
          upsert: true,
        },
      });
      if (ops.length >= BATCH) await flush();
    }
    await flush();
    await BingoRound.updateOne({ _id: round._id }, { $set: { open: false, ended_at: new Date() } });
  }

  async list(bingoId) {
    const [rounds, claims] = await Promise.all([
      BingoRound.find({ bingoId }).sort({ number: -1 }).lean(),
      BingoClaim.find({ bingoId }, { roundId: 1, playerName: 1, winner: 1 }).lean(),
    ]);
    return rounds.map(({ ballots, ...round }) => {
      const own = claims.filter((c) => String(c.roundId) === String(round._id));
      return {
        ...round,
        ballots_count: ballots.length,
        claims_count: own.length,
        winners: [...new Set(own.filter((c) => c.winner).map((c) => c.playerName))],
      };
    });
  }

  async detail(bingoId, roundId) {
    const round = await BingoRound.findOne({ _id: roundId, bingoId }).lean();
    if (!round) return null;
    const fields = { cardboard_code: 1, playerName: 1, _id: 0 };
    const [claims, cards] = await Promise.all([
      BingoClaim.find({ roundId }).sort({ created_at: 1 }).lean(),
      round.open
        ? BingoCardboard.find({ bingoId }, fields).lean()
        : BingoRoundCard.find({ roundId }, fields).lean(),
    ]);
    cards.sort((a, b) => a.playerName.localeCompare(b.playerName, "es"));
    return { ...round, claims, cards };
  }

  async card(bingoId, roundId, code) {
    const round = await BingoRound.findOne({ _id: roundId, bingoId }, { open: 1 }).lean();
    if (!round) return null;
    if (!round.open) return BingoRoundCard.findOne({ roundId, cardboard_code: code }).lean();
    const card = await BingoCardboard.findOne({ bingoId, cardboard_code: code }).lean();
    if (!card) return null;
    const bingo = await Bingo.findById(bingoId, { bingo_values: 1 }).lean();
    return {
      cardboard_code: card.cardboard_code,
      playerName: card.playerName,
      cells: syncCard(card.game_card_values, bingo?.bingo_values),
    };
  }

  async deleteByBingo(bingoId) {
    await Promise.all([
      BingoRound.deleteMany({ bingoId }),
      BingoClaim.deleteMany({ bingoId }),
      BingoRoundCard.deleteMany({ bingoId }),
    ]);
  }
}

export default new BingoRoundService();
