import { useState } from "react";
import { useParams } from "react-router-dom";
import bingoServices from "../../services/bingoService";
import { useLoading } from "../../context/LoadingContext";
import { PageShell, FormCard, Field, FormError } from "../../components/PageShell";

const MAX_INFO = 300;

// /bingo/:bingoId/addValue — Formulario público para aportar un valor al bingo
// (p. ej. las empresas de un evento).
export const BingoAddValue = () => {
  const { bingoId } = useParams();
  const { showLoading, hideLoading } = useLoading();
  const [infoEmpresa, setInfoEmpresa] = useState("");
  const [nombreEmpresa, setNombreEmpresa] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const addBingoValue = async (e) => {
    e.preventDefault();
    if (!nombreEmpresa || !infoEmpresa) {
      setError("Escribe el nombre y los datos de la empresa.");
      return;
    }
    setError("");
    try {
      await bingoServices.addBingoValue(
        bingoId,
        {
          ballot_type: "default",
          ballot_value: infoEmpresa,
          carton_type: "default",
          carton_value: nombreEmpresa,
        },
        showLoading,
        hideLoading
      );
      setSent(true);
    } catch (err) {
      console.error("Error:", err);
      setError("No pudimos enviar la información. Inténtalo de nuevo en un momento.");
    }
  };

  return (
    <PageShell>
      <FormCard
        title="Información de la empresa"
        subtitle="Toda la información proporcionada está protegida conforme a la Ley de Habeas Data."
      >
        {sent ? (
          <p role="status" className="bg-green-500/10 px-4 py-3 text-green-200">
            ¡Gracias! Recibimos tu información. Espera un momento a que inicie la actividad.
          </p>
        ) : (
          <form onSubmit={addBingoValue} className="flex flex-col gap-4">
            <Field
              id="company-name"
              label="Empresa"
              type="text"
              value={nombreEmpresa}
              onChange={(e) => setNombreEmpresa(e.target.value)}
              maxLength={80}
            />
            <div className="flex flex-col gap-1.5">
              <label htmlFor="company-info" className="text-sm font-medium text-gray-200">
                Datos de la empresa
              </label>
              <textarea
                id="company-info"
                rows={4}
                value={infoEmpresa}
                onChange={(e) => setInfoEmpresa(e.target.value)}
                maxLength={MAX_INFO}
                className="w-full border px-4 py-2.5 focus:border-brand focus:ring-brand"
              />
              <p className="text-sm text-mist">
                {infoEmpresa.length}/{MAX_INFO} caracteres máximo
              </p>
            </div>
            <FormError>{error}</FormError>
            <button type="submit" className="k-btn px-4 py-3.5">
              Enviar información
            </button>
          </form>
        )}
      </FormCard>
    </PageShell>
  );
};
