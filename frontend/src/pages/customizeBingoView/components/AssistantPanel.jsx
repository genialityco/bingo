import { useContext, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { PaperAirplaneIcon, SparklesIcon, XMarkIcon } from "@heroicons/react/24/solid";
import assistantService from "../../../services/assistantService";
import bingoServices from "../../../services/bingoService";
import bingoFigureServices from "../../../services/bingoFigureServices";
import { NewBingoContext } from "../context/NewBingoContext";
import { ASSISTANT_EXAMPLES, applyAssistantPatch, toAssistantDraft } from "../assistantDraft";

const noop = () => {};

// Texto del asistente: respeta los saltos de línea y muestra **así** en negrita.
const RichText = ({ text }) =>
  String(text)
    .split(/(\*\*[^*]+\*\*)/g)
    .map((part, i) =>
      /^\*\*[^*]+\*\*$/.test(part) ? <strong key={i}>{part.slice(2, -2)}</strong> : part.replace(/^#+\s*/gm, "")
    );

// Asistente de IA del editor: la persona pide cambios en lenguaje natural y se
// aplican como cambios sin guardar (la figura se guarda al instante, como en su paso).
// initialMessages: conversación que empezó al crear el bingo ("Nuevo bingo" con IA).
const AssistantPanel = ({ isTemplate, bingoId, initialMessages }) => {
  const { bingo, updateBingo, patchSaved } = useContext(NewBingoContext);
  const [open, setOpen] = useState(Boolean(initialMessages?.length));
  const [messages, setMessages] = useState(initialMessages || []); // { role, text, changes? }
  const [input, setInput] = useState("");
  const [thinking, setThinking] = useState(false);
  const [error, setError] = useState("");
  const listRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, thinking]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  const applyFigure = async (id) => {
    if (!id || isTemplate || !bingoId) return;
    try {
      await bingoServices.updateBingo(bingoId, { bingo_figure: id }, noop, noop);
      patchSaved({ bingo_figure: await bingoFigureServices.getFigureById(id) });
    } catch {
      setError("No se pudo guardar la figura elegida. Elígela en el paso Figuras.");
    }
  };

  const send = async (text) => {
    const message = text.trim();
    if (!message || thinking) return;
    setError("");
    setInput("");
    const history = messages.map(({ role, text: t }) => ({ role, text: t }));
    setMessages((prev) => [...prev, { role: "user", text: message }]);
    setThinking(true);
    try {
      const { reply, patch, changes } = await assistantService.chat({
        message,
        history,
        draft: toAssistantDraft(bingo, isTemplate),
      });
      const { figure_id: figure, ...rest } = patch || {};
      if (Object.keys(rest).length) updateBingo((prev) => applyAssistantPatch(prev, rest));
      if (figure) await applyFigure(figure);
      setMessages((prev) => [...prev, { role: "model", text: reply, changes }]);
    } catch (e) {
      setError(e.message);
      // El mensaje no se pierde: vuelve al campo para reintentar.
      setMessages((prev) => prev.slice(0, -1));
      setInput(message);
    } finally {
      setThinking(false);
    }
  };

  const onKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send(input);
    }
  };

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="fixed bottom-5 right-5 z-40 flex items-center gap-2 rounded-full bg-gradient-to-r from-indigo-600 to-fuchsia-600 px-5 py-3 font-semibold text-white shadow-xl shadow-indigo-600/30 hover:brightness-110"
        >
          <SparklesIcon className="h-5 w-5" />
          Asistente IA
        </button>
      )}

      <AnimatePresence>
        {open && (
          <motion.aside
            aria-label="Asistente IA"
            className="fixed inset-0 z-50 flex flex-col bg-white shadow-2xl sm:inset-auto sm:bottom-5 sm:right-5 sm:top-24 sm:w-[25rem] sm:rounded-2xl sm:ring-1 sm:ring-gray-200"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
          >
            <header className="flex items-center gap-3 border-b border-gray-100 px-4 py-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-fuchsia-600 text-white">
                <SparklesIcon className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-bold text-gray-900">Asistente IA</p>
                <p className="text-xs text-gray-500">Pide cambios con tus palabras. Tú decides si guardas.</p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Cerrar asistente"
                className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100"
              >
                <XMarkIcon className="h-5 w-5" />
              </button>
            </header>

            <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
              {messages.length === 0 && (
                <div className="space-y-3">
                  <p className="text-sm text-gray-700">
                    Cuéntame cómo quieres tu {isTemplate ? "plantilla" : "bingo"} y lo configuro por ti: tamaño, balotas
                    (números o palabras), estilo{isTemplate ? "" : " y figura para ganar"}. Por ejemplo:
                  </p>
                  {ASSISTANT_EXAMPLES.map((example) => (
                    <button
                      key={example}
                      type="button"
                      onClick={() => send(example)}
                      className="block w-full rounded-xl border border-indigo-100 bg-indigo-50 px-3 py-2 text-left text-sm text-indigo-900 hover:bg-indigo-100"
                    >
                      «{example}»
                    </button>
                  ))}
                </div>
              )}
              {messages.map((m, i) => (
                <div key={i} className={m.role === "user" ? "flex justify-end" : "flex justify-start"}>
                  <div
                    className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-sm ${
                      m.role === "user" ? "bg-indigo-600 text-white" : "bg-gray-100 text-gray-900"
                    }`}
                  >
                    {m.role === "model" ? <RichText text={m.text} /> : m.text}
                    {m.changes?.length > 0 && (
                      <p className="mt-2 border-t border-gray-200 pt-1.5 text-xs text-gray-500">
                        Cambié: {m.changes.join(", ")}. Revisa y presiona «Guardar».
                      </p>
                    )}
                  </div>
                </div>
              ))}
              {thinking && (
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1 rounded-2xl bg-gray-100 px-4 py-3" aria-label="El asistente está escribiendo">
                    {[0, 1, 2].map((d) => (
                      <span
                        key={d}
                        className="h-2 w-2 animate-bounce rounded-full bg-gray-400"
                        style={{ animationDelay: `${d * 150}ms` }}
                      />
                    ))}
                  </div>
                  <span className="text-xs text-gray-400">Configurando… puede tardar unos segundos</span>
                </div>
              )}
            </div>

            {error && <p role="alert" className="mx-4 mb-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                send(input);
              }}
              className="flex items-end gap-2 border-t border-gray-100 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
            >
              <label htmlFor="assistant-input" className="sr-only">
                Mensaje para el asistente
              </label>
              <textarea
                id="assistant-input"
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={onKeyDown}
                rows={2}
                maxLength={2000}
                placeholder="Ej.: hazlo de 4x4 y con colores navideños"
                className="flex-1 resize-none rounded-xl border border-gray-300 px-3 py-2 text-sm focus:border-indigo-600 focus:ring-indigo-600"
              />
              <button
                type="submit"
                disabled={thinking || !input.trim()}
                aria-label="Enviar"
                className="rounded-xl bg-indigo-600 p-3 text-white hover:bg-indigo-500 disabled:opacity-40"
              >
                <PaperAirplaneIcon className="h-5 w-5" />
              </button>
            </form>
          </motion.aside>
        )}
      </AnimatePresence>
    </>
  );
};

export default AssistantPanel;
