import { useState } from "react";
import { Dialog, DialogBody } from "@material-tailwind/react";

// Se muestra solo si el jugador aún no tiene cartón en esta sala:
// recibe uno nuevo o recupera el suyo con el código (por ejemplo, desde otro dispositivo).
export function MessageDialog({ open, onNewCardboard, getExistingCardboard }) {
  const [showInputCode, setShowInputCode] = useState(false);
  const [code, setCode] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleUseExistingCardboard = async (e) => {
    e.preventDefault();
    if (!code.trim()) return;
    setSubmitting(true);
    await getExistingCardboard(code.trim());
    setSubmitting(false);
  };

  return (
    <Dialog open={!!open} size="xs" handler={() => {}}>
      <DialogBody className="p-6">
        {!showInputCode ? (
          <div className="flex flex-col text-center gap-5">
            <div>
              <h2 className="text-xl font-bold text-gray-900">¿Cómo quieres jugar?</h2>
              <p className="mt-1 text-sm text-gray-600">
                Te damos un cartón nuevo, o recupera el tuyo con su código.
              </p>
            </div>
            <div className="flex flex-col gap-3">
              <button
                onClick={onNewCardboard}
                className="rounded-xl bg-green-600 px-4 py-3 font-semibold text-white hover:bg-green-500"
              >
                Dame un cartón nuevo
              </button>
              <button
                onClick={() => setShowInputCode(true)}
                className="rounded-xl border border-gray-300 px-4 py-3 font-semibold text-gray-700 hover:bg-gray-50"
              >
                Ya tengo un cartón
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleUseExistingCardboard} className="flex flex-col gap-4">
            <div>
              <h2 className="text-xl font-bold text-gray-900">Recupera tu cartón</h2>
              <p className="mt-1 text-sm text-gray-600">
                Escribe el código que aparece en tu cartón.
              </p>
            </div>
            <label htmlFor="cardboard-code" className="sr-only">
              Código del cartón
            </label>
            <input
              id="cardboard-code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              autoFocus
              autoComplete="off"
              placeholder="Código del cartón"
              className="w-full rounded-xl border border-gray-300 px-4 py-2.5 text-center text-lg font-semibold tracking-widest uppercase placeholder:normal-case placeholder:tracking-normal placeholder:font-normal"
            />
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setShowInputCode(false)}
                className="flex-1 rounded-xl border border-gray-300 px-4 py-2.5 font-semibold text-gray-700 hover:bg-gray-50"
              >
                Volver
              </button>
              <button
                type="submit"
                disabled={submitting || !code.trim()}
                className="flex-1 rounded-xl bg-gray-900 px-4 py-2.5 font-semibold text-white hover:bg-gray-800 disabled:opacity-50"
              >
                {submitting ? "Buscando…" : "Usar este cartón"}
              </button>
            </div>
          </form>
        )}
      </DialogBody>
    </Dialog>
  );
}
