import sendResponse from "../utils/sendResponse";
import { assistantEnabled, chat } from "../services/assistant.service";

// Mensajes al asistente por organizador y por día (cada mensaje cuesta tokens).
const DAILY_LIMIT = Number(process.env.ASSISTANT_DAILY_LIMIT) || 60;
const MAX_MESSAGE = 2000;
// Por instancia y en memoria: suficiente con una sola instancia (ver app.yaml).
const usage = new Map(); // uid -> { day, count }

const today = () => new Date().toISOString().slice(0, 10);

const takeQuota = (uid) => {
  const day = today();
  const entry = usage.get(uid);
  if (!entry || entry.day !== day) {
    if (usage.size > 10000) usage.clear();
    usage.set(uid, { day, count: 1 });
    return true;
  }
  if (entry.count >= DAILY_LIMIT) return false;
  entry.count++;
  return true;
};

class AssistantController {
  // POST /assistant/chat - { message, history, draft } -> { reply, patch, changes }
  async chat(req, res) {
    if (!assistantEnabled()) {
      return sendResponse(res, 503, null, "El asistente no está configurado.");
    }
    const message = typeof req.body?.message === "string" ? req.body.message.trim() : "";
    if (!message) return sendResponse(res, 400, null, "Escribe un mensaje.");
    if (message.length > MAX_MESSAGE) {
      return sendResponse(res, 400, null, `El mensaje es muy largo (máximo ${MAX_MESSAGE} caracteres).`);
    }
    if (!takeQuota(req.user.uid)) {
      return sendResponse(res, 429, null, "Llegaste al límite de mensajes al asistente por hoy. Vuelve mañana.");
    }
    try {
      const result = await chat({
        uid: req.user.uid,
        message,
        history: Array.isArray(req.body.history) ? req.body.history : [],
        draft: req.body.draft || {},
      });
      sendResponse(res, 200, result);
    } catch (error) {
      console.error("Error del asistente:", error?.status, error?.message);
      const busy = error?.status === 429 || error?.status === 503;
      sendResponse(
        res,
        busy ? 503 : 500,
        null,
        busy ? "El asistente está muy ocupado. Intenta en un momento." : "El asistente no pudo responder. Intenta de nuevo."
      );
    }
  }
}

export default new AssistantController();
