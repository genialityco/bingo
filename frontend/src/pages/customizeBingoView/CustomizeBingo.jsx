import { useContext, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  Squares2X2Icon,
  HashtagIcon,
  PaintBrushIcon,
  TrophyIcon,
  ExclamationTriangleIcon,
} from "@heroicons/react/24/outline";

import bingoServices from "../../services/bingoService";
import bingoTemplateServices from "../../services/bingoTemplateService";
import { NewBingoContext } from "./context/NewBingoContext";
import { useLoading } from "../../context/LoadingContext";
import {
  handleAppearanceImageUploads,
  handleBingoValuesImageUploads,
} from "../../utils/imageUploadHelpers";
import { playableCells } from "./editorUtils";

import { CustomBingoViewHeader } from "./components/CustomBingoViewHeader";
import CardSection from "./components/sections/CardSection";
import ValuesSection from "./components/sections/ValuesSection";
import AppearanceSection from "./components/sections/AppearanceSection";
import FiguresBingo from "./components/FiguresBingo/FiguresBingo";

// Campos que edita esta pantalla. No se envía nada más (por ejemplo el
// historial de balotas o la figura), para no pisar el estado de una partida.
const EDITABLE_FIELDS = ["name", "dimensions", "positions_disabled", "bingo_values", "bingo_appearance"];

const pickEditable = (bingo) =>
  structuredClone(Object.fromEntries(EDITABLE_FIELDS.map((k) => [k, bingo[k]])));

// Editor de una sala (/organizador/bingos/:id/editar) o de una plantilla
// (/organizador/plantillas/:id/editar, /organizador/plantillas/nueva).
const CustomizeBingo = ({ isTemplate = false }) => {
  const { bingo, loadBingo, resetBingo, dirty, markSaved } = useContext(NewBingoContext);
  const { showLoading, hideLoading } = useLoading();
  const { bingoId } = useParams();
  const navigate = useNavigate();
  const isNew = !bingoId;

  const [section, setSection] = useState("carton");
  const [loaded, setLoaded] = useState(isNew);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [nameError, setNameError] = useState("");
  const [toast, setToast] = useState(null);

  const notify = (color, message, ms = 3000) => {
    setToast({ color, message });
    setTimeout(() => setToast(null), ms);
  };

  useEffect(() => {
    resetBingo();
    setSection("carton");
    setLoadError("");
    if (isNew) {
      setLoaded(true);
      return;
    }
    setLoaded(false);
    (async () => {
      try {
        const data = isTemplate
          ? await bingoTemplateServices.getTemplateById(bingoId)
          : await bingoServices.getBingoById(bingoId, showLoading, hideLoading);
        loadBingo(data);
        setLoaded(true);
      } catch {
        setLoadError(`No pudimos cargar ${isTemplate ? "la plantilla" : "el bingo"}.`);
      }
    })();
  }, [bingoId, isTemplate]);

  // Aviso del navegador al cerrar o recargar con cambios sin guardar.
  useEffect(() => {
    if (!dirty) return;
    const handler = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  useEffect(() => {
    if (nameError && bingo.name?.trim()) setNameError("");
  }, [bingo.name]);

  const handleSave = async () => {
    if (!bingo.name?.trim()) {
      setNameError("El nombre es obligatorio.");
      setSection("carton");
      return;
    }
    setSaving(true);
    try {
      const payload = pickEditable(bingo);
      payload.name = payload.name.trim();
      // Las imágenes nuevas (base64) se suben a Firebase y se reemplazan por su URL.
      await handleAppearanceImageUploads(payload.bingo_appearance || {});
      await handleBingoValuesImageUploads(payload.bingo_values || []);

      if (isNew) {
        await bingoTemplateServices.createTemplate(payload);
        markSaved();
        navigate("/organizador");
        return;
      }
      let saved;
      if (isTemplate) {
        saved = await bingoTemplateServices.updateTemplate(bingoId, payload);
      } else {
        saved = await bingoServices.updateBingo(bingoId, payload, showLoading, hideLoading);
      }
      // Quedarse con las URLs subidas para no volver a subir las imágenes.
      // Y con los _id que el servidor dio a los valores nuevos: sin ellos, el siguiente
      // guardado crearía otros y los cartones ya repartidos apuntarían a balotas inexistentes.
      loadBingo({ ...bingo, ...payload, bingo_values: saved?.data?.bingo_values || payload.bingo_values });
      const playing = !isTemplate && saved?.data?.history_of_ballots?.length > 0;
      notify(
        "green",
        playing
          ? "Cambios guardados. Si cambiaste el cartón o las balotas, los jugadores recibirán cartones nuevos al reiniciar el bingo."
          : "Cambios guardados",
        playing ? 7000 : undefined
      );
    } catch (error) {
      console.error("Error al guardar el bingo", error);
      notify("red", "No se pudieron guardar los cambios. Intenta de nuevo.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    try {
      const { status } = isTemplate
        ? await bingoTemplateServices.deleteTemplate(bingoId)
        : await bingoServices.deleteBingo(bingoId, showLoading, hideLoading);
      if (status === "Success") {
        markSaved();
        navigate("/organizador");
      }
    } catch (error) {
      console.error(error);
      notify("red", "No se pudo eliminar. Intenta de nuevo.");
    }
  };

  const values = bingo.bingo_values?.length || 0;
  const freeCells = bingo.positions_disabled?.length || 0;
  const missingValues = values < playableCells(bingo);
  const hasCustomLook = Object.entries(bingo.bingo_appearance || {}).some(
    ([k, v]) => k !== "_id" && v
  );

  const sections = [
    {
      id: "carton",
      label: "Cartón",
      summary: `${bingo.dimensions || "5x5"}${freeCells ? ` · ${freeCells} libre${freeCells > 1 ? "s" : ""}` : ""}`,
      icon: Squares2X2Icon,
      warn: !!nameError,
    },
    {
      id: "valores",
      label: "Balotas",
      summary: `${values} ${values === 1 ? "balota" : "balotas"}`,
      icon: HashtagIcon,
      warn: missingValues,
    },
    {
      id: "apariencia",
      label: "Apariencia",
      summary: hasCustomLook ? "Personalizada" : "Por defecto",
      icon: PaintBrushIcon,
    },
    {
      id: "figuras",
      label: "Figuras",
      summary: "Para ganar",
      icon: TrophyIcon,
    },
  ];

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-gray-50">
      <CustomBingoViewHeader
        name={bingo.name}
        isTemplate={isTemplate}
        isNew={isNew}
        bingoId={bingoId}
        saving={saving}
        dirty={dirty}
        onSave={handleSave}
        onDelete={handleDelete}
      />

      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-xl px-5 py-3 text-sm font-semibold text-white shadow-lg ${
            toast.color === "green" ? "bg-green-600" : "bg-red-600"
          }`}
        >
          {toast.message}
        </div>
      )}

      <div className="mx-auto max-w-6xl px-4 py-6">
        {loadError ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-red-800">{loadError}</div>
        ) : !loaded ? (
          <p className="py-16 text-center text-gray-500">Cargando…</p>
        ) : (
          <div className="flex flex-col gap-6 lg:flex-row">
            <nav className="lg:w-56 lg:shrink-0" aria-label="Secciones del editor">
              <ol className="flex gap-2 overflow-x-auto pb-1 lg:sticky lg:top-40 lg:flex-col lg:overflow-visible">
                {sections.map((s, i) => {
                  const active = section === s.id;
                  const Icon = s.icon;
                  return (
                    <li key={s.id} className="shrink-0">
                      <button
                        type="button"
                        onClick={() => setSection(s.id)}
                        aria-current={active ? "step" : undefined}
                        className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                          active
                            ? "bg-white shadow-sm ring-1 ring-gray-200"
                            : "text-gray-600 hover:bg-white/70"
                        }`}
                      >
                        <span
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                            active ? "bg-indigo-600 text-white" : "bg-gray-200 text-gray-600"
                          }`}
                        >
                          <Icon className="h-4 w-4" />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-sm font-semibold text-gray-900">
                            <span className="text-gray-400">{i + 1}.</span> {s.label}
                          </span>
                          <span className={`flex items-center gap-1 text-xs ${s.warn ? "text-amber-700" : "text-gray-500"}`}>
                            {s.warn && <ExclamationTriangleIcon className="h-3.5 w-3.5" />}
                            {s.summary}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </nav>

            <div className="min-w-0 flex-1">
              {section === "carton" && <CardSection nameError={nameError} />}
              {section === "valores" && <ValuesSection />}
              {section === "apariencia" && <AppearanceSection />}
              {section === "figuras" && <FiguresBingo />}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default CustomizeBingo;
