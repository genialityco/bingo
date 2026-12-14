import express from "express";
import BingoController from "../controllers/bingoController";
import BingoRoundController from "../controllers/bingoRoundController";
import Bingo from "../models/bingo";
import {
  requireAuth,
  requireOrganizer,
  requireOwner,
  stripProtectedFields,
} from "../middleware/auth";

const router = express.Router();
const owner = [requireOrganizer, requireOwner(Bingo)];

// --- Organizador: sus salas ---
router.post("/bingos", requireOrganizer, stripProtectedFields("bingo_code"), BingoController.createBingo);
router.get("/bingos", requireOrganizer, BingoController.getAllBingos);

// --- Jugadores: lectura pública ---
// Solo permite buscar por bingo_code (lo valida el controlador).
router.get("/bingos/search", BingoController.findBingoByField);
router.post("/bingos/sangBingo", requireAuth, BingoController.sangBingo);
router.get("/bingos/:id", BingoController.getBingoById);
// Formulario público para que terceros (p. ej. empresas de un evento) aporten
// un valor al bingo. El controlador valida y limita lo que se guarda.
router.post("/bingos/:id/addBingoValue", BingoController.addBingoValue);

// --- Anfitrión: solo el dueño de la sala ---
router.put("/bingos/:id/ballots", ...owner, BingoController.addBallotToHistory);
router.post("/bingos/:id/end", ...owner, BingoController.markGameEnd);
router.put("/bingos/:id/capacity", ...owner, BingoController.updateBingoCapacity);
router.put("/bingos/:id", ...owner, stripProtectedFields("bingo_code"), BingoController.updateBingo);
router.delete("/bingos/:id", ...owner, BingoController.deleteBingo);
// Histórico de partidas: balotas, cantos de bingo y cartones.
router.get("/bingos/:id/rounds", ...owner, BingoRoundController.list);
router.get("/bingos/:id/rounds/:roundId", ...owner, BingoRoundController.detail);
router.get("/bingos/:id/rounds/:roundId/cards/:code", ...owner, BingoRoundController.card);

export default router;
