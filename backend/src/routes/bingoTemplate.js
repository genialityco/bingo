import express from "express";
import BingoTemplateController from "../controllers/bingoTemplateController";
import BingoTemplate from "../models/bingoTemplate";
import { requireOrganizer, requireOwner, stripProtectedFields } from "../middleware/auth";

const router = express.Router();
const owner = [requireOrganizer, requireOwner(BingoTemplate)];

// Plantillas: las propias del organizador más el catálogo público.
// `is_public` no se acepta del cliente: el catálogo se administra con scripts/owner-tools.js.
router.post("/bingoTemplate", requireOrganizer, stripProtectedFields("is_public"), BingoTemplateController.createBingo);
router.get("/bingoTemplate", requireOrganizer, BingoTemplateController.listAllBingos);
router.get("/bingoTemplate/:id", requireOrganizer, BingoTemplateController.getBingoById);
router.put("/bingoTemplate/:id", ...owner, stripProtectedFields("is_public"), BingoTemplateController.updateBingo);
router.delete("/bingoTemplate/:id", ...owner, BingoTemplateController.deleteBingo);

export default router;
