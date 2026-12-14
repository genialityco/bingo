import Bingo from "../models/bingo";
import BingoRoundService from "./bingoRound.service";
const { getCached } = require("../utils/bingoCache");
const { keepValueIds } = require("../utils/cardValues");

// Si cambia alguno, los jugadores conectados vuelven a pedir el bingo.
const CONFIG_FIELDS = ["name", "dimensions", "positions_disabled", "bingo_values", "bingo_appearance"];

class BingoServices {
  async createBingo(data) {
    try {
      const bingo = new Bingo(data);
      await bingo.save();
      return bingo;
    } catch (error) {
      console.error("Error creating bingo:", error);
      throw error;
    }
  }

  // Lecturas cacheadas: devuelven objetos planos compartidos, no los modifiques.
  async getBingoById(id) {
    try {
      return await getCached(`id:${id}`, () =>
        Bingo.findById(id).populate("bingo_figure").lean()
      );
    } catch (error) {
      console.error("Error finding bingo:", error);
      throw error;
    }
  }

  // Estado mínimo que necesita un jugador al conectarse o reconectarse.
  async getBingoState(id) {
    return getCached(`state:${id}`, () =>
      Bingo.findById(id, { history_of_ballots: 1, bingo_figure: 1, updated_at: 1 }).lean()
    );
  }

  async findBingoByField(fieldName, value) {
    try {
      if (fieldName === "bingo_code") {
        // Los códigos nuevos van en mayúsculas; los antiguos conservan su forma.
        return await getCached(`code:${value}`, () =>
          Bingo.findOne({ bingo_code: { $in: [value, value.toUpperCase()] } })
            .populate("bingo_figure")
            .lean()
        );
      }
      const query = {};
      query[fieldName] = value;
      const bingo = await Bingo.findOne(query).populate("bingo_figure");
      if (!bingo) {
        // Devuelve null para indicar que no se encontró el bingo
        return null;
      }
      return bingo;
    } catch (error) {
      console.error(`Error finding bingo by ${fieldName}:`, error);
      throw new Error(`Error finding bingo: ${error.message}`);
    }
  }

  async addBallotToHistory(bingoId, ballot) {
    try {
      const bingo = await this._findBingoById(bingoId);
      bingo.history_of_ballots.push(ballot);
      await bingo.save();
      await BingoRoundService.quietly(() => BingoRoundService.recordBallot(bingo, ballot));
      return bingo;
    } catch (error) {
      console.error("Error add ballot to history:", error);
      throw error;
    }
  }

  async markGameEnd(bingoId, winners) {
    try {
      const bingo = await this._findBingoById(bingoId);
      if (bingo) {
        bingo.end_time = new Date();
        bingo.number_of_winners = winners.length;
        bingo.winners = winners;
        await bingo.save();
        return bingo;
      }
    } catch (error) {
      console.error("Error at the end of the game:", error);
      throw error;
    }
  }

  async updateBingoCapacity(bingoId, capacity) {
    try {
      const bingo = await Bingo.findByIdAndUpdate(bingoId, { capacity: capacity }, { returnDocument: "after" });
      return bingo;
    } catch (error) {
      console.error("Error updating bingo capacity:", error);
      throw error;
    }
  }

  async getAllBingos(filter = {}) {
    try {
      const bingos = await Bingo.find(filter).sort({ _id: -1 });
      return bingos;
    } catch (error) {
      console.error("Error getting all bingos:", error);
      throw error;
    }
  }

  async addBingoValue (bingoId, updateData) {
    try {
      const updatedBingo = await Bingo.findByIdAndUpdate(
        bingoId,
        { $push: { bingo_values: updateData } },
        {
          returnDocument: "after",
        }
      );
      return updatedBingo;
    } catch (error) {
      console.error("Error updating bingo:", error);
      throw error;
    }
  }

  async updateBingo(bingoId, updateData) {
    try {
      const data = { ...updateData };
      if (Array.isArray(data.bingo_values)) {
        const old = await Bingo.findById(bingoId, { bingo_values: 1 }).lean();
        data.bingo_values = keepValueIds(data.bingo_values, old?.bingo_values);
      }
      // updated_at es la versión de la configuración: la compara el jugador al reconectarse.
      delete data.updated_at;
      if (CONFIG_FIELDS.some((f) => f in data)) data.updated_at = new Date();

      // Reiniciar el bingo termina la partida en curso.
      if (Array.isArray(data.history_of_ballots) && !data.history_of_ballots.length) {
        await BingoRoundService.quietly(() => BingoRoundService.close(bingoId));
      }
      const updatedBingo = await Bingo.findByIdAndUpdate(bingoId, data, {
        returnDocument: "after",
      });
      return updatedBingo;
    } catch (error) {
      console.error("Error updating bingo:", error);
      throw error;
    }
  }

  async deleteBingo(id) {
    try {
      const result = await Bingo.findByIdAndDelete(id);
      await BingoRoundService.quietly(() => BingoRoundService.deleteByBingo(id));
      return result;
    } catch (error) {
      console.error("Error deleting bingo:", error);
      throw error;
    }
  }

  async _findBingoById(id) {
    const bingo = await Bingo.findById(id);
    if (!bingo) throw new Error(`Bingo with ID ${id} not found`);
    return bingo;
  }
}

export default new BingoServices();
