import express from "express";
import BingoFigureController from "../controllers/bingoFigureController";
import BingoFigure from "../models/bingoFigure";
import {
  optionalAuth,
  requireOrganizer,
  requireOwner,
  stripProtectedFields,
} from "../middleware/auth";

const router = express.Router();
const owner = [requireOrganizer, requireOwner(BingoFigure)];

// Figuras: catálogo (sin dueño) + las que cree cada organizador.
router.post("/figure", requireOrganizer, stripProtectedFields(), BingoFigureController.createTemplate);
router.get("/figure", optionalAuth, BingoFigureController.getAllTemplates);
router.get("/figure/:id", BingoFigureController.getTemplate);
router.put("/figure/:id", ...owner, stripProtectedFields(), BingoFigureController.updateTemplate);
router.delete("/figure/:id", ...owner, BingoFigureController.deleteTemplate);

export default router;
