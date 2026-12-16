import { apiAssistant } from "./index";

// Asistente de IA para crear y configurar bingos (backend: POST /assistant/chat).
const assistantService = {
  // message: lo que escribe el organizador. history: [{ role: "user" | "model", text }].
  // draft: borrador del bingo (ver toAssistantDraft). Devuelve { reply, patch, changes }.
  chat: async ({ message, history, draft }) => {
    try {
      const response = await apiAssistant.post("/chat", { message, history, draft });
      return response.data.data;
    } catch (error) {
      // El backend explica el problema (límite diario, no configurado…) en `message`.
      const text = error?.response?.data?.message;
      throw new Error(text || "No pudimos hablar con el asistente. Revisa tu conexión.");
    }
  },
};

export default assistantService;
