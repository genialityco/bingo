import { apiBingo } from "./index";

// Histórico de partidas de un bingo (solo su organizador).
const get = async (path) => (await apiBingo.get(path)).data.data;

const bingoRoundService = {
  list: (bingoId) => get(`/${bingoId}/rounds`),
  detail: (bingoId, roundId) => get(`/${bingoId}/rounds/${roundId}`),
  card: (bingoId, roundId, code) =>
    get(`/${bingoId}/rounds/${roundId}/cards/${encodeURIComponent(code)}`),
};

export default bingoRoundService;
