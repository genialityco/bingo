import express from "express";
import BingoCardoardController from "../controllers/bingoCardboardController";
import { requireAuth, stripProtectedFields } from "../middleware/auth";

const router = express.Router();

// Cartones: cada jugador (sesión anónima incluida) solo toca el suyo.
// El dueño de la sala puede consultarlos para verificar ganadores.
router.post("/cardboard", requireAuth, stripProtectedFields("userId", "cardboard_code", "layout_key", "card_version"), BingoCardoardController.createCardboard);
router.get("/cardboard/search", requireAuth, BingoCardoardController.findCardboardByField);
// Recuperar un cartón en otro dispositivo con su código: pasa a ser del usuario actual.
router.post("/cardboard/claim", requireAuth, BingoCardoardController.claimCardboard);
router.get("/cardboard/:id", requireAuth, BingoCardoardController.getCardboard);
router.put(
  "/cardboard/:id",
  requireAuth,
  stripProtectedFields("userId", "bingoId", "cardboard_code", "layout_key"),
  BingoCardoardController.updateCardboard
);
router.delete("/cardboard/:id", requireAuth, BingoCardoardController.deleteCardboard);

export default router;
