import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import bingoServices from "../../services/bingoService";
import { useAuth } from "../../context/AuthContext";
import { useLoading } from "../../context/LoadingContext";
import { authErrorMessage } from "../../utils/authErrors";
import { PageShell, FormCard, Field, FormError } from "../../components/PageShell";

// /jugar?codigo=XXXX — El jugador confirma el código de la sala y su nombre.
// No necesita cuenta: se crea una sesión anónima con ese nombre.
export const JoinGame = () => {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { userName, playAs } = useAuth();
  const { showLoading, hideLoading } = useLoading();

  const [code, setCode] = useState(params.get("codigo") || "");
  const [name, setName] = useState(userName || "");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const cleanCode = code.trim();
    const cleanName = name.trim();
    if (!cleanCode || !cleanName) {
      setError("Escribe el código de la sala y tu nombre.");
      return;
    }
    setError("");
    setSubmitting(true);
    try {
      const response = await bingoServices.findBingoByField(
        "bingo_code",
        cleanCode,
        showLoading,
        hideLoading
      );
      if (response?.status !== "Success") {
        setError("No encontramos una sala con ese código. Revísalo con el organizador.");
        return;
      }
      await playAs(cleanName.slice(0, 40));
      navigate(`/jugar/${encodeURIComponent(response.data.bingo_code)}`);
    } catch (err) {
      setError(
        err?.code?.startsWith("auth/")
          ? authErrorMessage(err)
          : "No encontramos una sala con ese código. Revísalo con el organizador."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PageShell>
      <FormCard title="Entrar a una sala" subtitle="No necesitas cuenta, solo tu nombre.">
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <Field
            id="join-code"
            label="Código de la sala"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            autoComplete="off"
            autoFocus={!code}
            className="w-full rounded-xl border border-gray-300 px-4 py-2.5 text-center text-lg font-semibold tracking-widest uppercase focus:border-green-600 focus:ring-green-600"
          />
          <Field
            id="join-name"
            label="Tu nombre"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={40}
            autoComplete="nickname"
            autoFocus={!!code}
            placeholder="Así te verán los demás jugadores"
          />
          <FormError>{error}</FormError>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-xl bg-green-600 px-4 py-3 font-semibold text-white shadow-lg shadow-green-600/30 hover:bg-green-500 disabled:opacity-60 transition"
          >
            {submitting ? "Entrando…" : "¡A jugar!"}
          </button>
        </form>
      </FormCard>
    </PageShell>
  );
};
