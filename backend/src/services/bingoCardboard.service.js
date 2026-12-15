import BingoCardboard from "../models/bingoCardboard";
const { layoutKey, fitsLayout, generateCard } = require("../utils/cardLayout");

const BATCH = 500;

class BingoCardboardServices {
  // Reemplaza los cartones que no corresponden a la configuración del bingo y
  // devuelve cuántos fueron. Cada jugador conserva su cartón (código y dueño).
  async renewCards(bingo) {
    const key = layoutKey(bingo);
    let renewed = 0;
    let ops = [];
    const flush = async () => {
      if (ops.length) await BingoCardboard.bulkWrite(ops, { ordered: false });
      ops = [];
    };
    const outdated = BingoCardboard.find(
      { bingoId: bingo._id, layout_key: { $ne: key } },
      { game_card_values: 1, layout_key: 1 }
    ).lean().cursor();
    for await (const card of outdated) {
      // Los cartones anteriores a layout_key solo se reemplazan si ya no sirven.
      const keep = !card.layout_key && fitsLayout(card.game_card_values, bingo);
      if (!keep) renewed++;
      ops.push({
        updateOne: {
          filter: { _id: card._id },
          update: keep
            ? { $set: { layout_key: key } }
            : {
                $set: { layout_key: key, game_card_values: generateCard(bingo), updated_at: new Date() },
                $inc: { card_version: 1 },
              },
        },
      });
      if (ops.length >= BATCH) await flush();
    }
    await flush();
    return renewed;
  }

  async createCardboard(data) {
    try {
      const cardboard = new BingoCardboard(data);
      await cardboard.save();
      return cardboard;
    } catch (error) {
      console.error("Error creating cardboard:", error);
      throw error;
    }
  }

  async getCardboard(id) {
    try {
      const cardboard = await BingoCardboard.findById(id);
      return cardboard;
    } catch (error) {
      console.error("Error finding cardboard:", error);
      throw error;
    }
  }

  async findCardboardByField(params) {
    const query = {};
    Object.keys(params).forEach(key => {
      query[key] = params[key];
    });
    const cardboards = await BingoCardboard.find(query);
    return cardboards;
  }

  async getAllCardboards() {
    try {
      const cardboards = await BingoCardboard.find({});
      return cardboards;
    } catch (error) {
      console.error("Error getting all cardboards:", error);
      throw error;
    }
  }

  // version: la del cartón que tiene el jugador; si ya se reemplazó, devuelve null.
  async updateCardboard(id, updateData, version) {
    try {
      const filter = { _id: id };
      if (version !== undefined) filter.card_version = version || { $in: [0, null] };
      const updateCardboard = await BingoCardboard.findOneAndUpdate(
        filter,
        updateData,
        { returnDocument: "after" }
      );
      return updateCardboard;
    } catch (error) {
      console.error("Error updating cardboard:", error);
      throw error;
    }
  }

  async deleteCardboard(id) {
    try {
      const result = await BingoCardboard.findByIdAndDelete(id);
      return result;
    } catch (error) {
      console.error("Error deleting cardboard:", error);
      throw error;
    }
  }
}

export default new BingoCardboardServices();
