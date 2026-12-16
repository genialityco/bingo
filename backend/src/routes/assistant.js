import express from "express";
import AssistantController from "../controllers/assistantController";
import { requireOrganizer } from "../middleware/auth";

const router = express.Router();

// Asistente de IA para crear y configurar bingos (solo organizadores).
router.post("/assistant/chat", requireOrganizer, AssistantController.chat);

export default router;
