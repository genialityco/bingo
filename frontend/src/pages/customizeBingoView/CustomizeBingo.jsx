import { useContext, useEffect, useState } from "react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  Squares2X2Icon,
  HashtagIcon,
  PaintBrushIcon,
  TrophyIcon,
  ExclamationTriangleIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckCircleIcon,
  PlayIcon,
  XMarkIcon,
} from "@heroicons/react/24/outline";

import bingoServices from "../../services/bingoService";
import bingoTemplateServices from "../../services/bingoTemplateService";
import bingoFigureServices from "../../services/bingoFigureServices";
import { NewBingoContext } from "./context/NewBingoContext";
import { useLoading } from "../../context/LoadingContext";
import {
  handleAppearanceImageUploads,
  handleBingoValuesImageUploads,
} from "../../utils/imageUploadHelpers";
import { figureId, playableCells } from "./editorUtils";

import { CustomBingoViewHeader } from "./components/CustomBingoViewHeader";
import CardSection from "./components/sections/CardSection";
import ValuesSection from "./components/sections/ValuesSection";
import AppearanceSection from "./components/sections/AppearanceSection";
import FiguresBingo from "./components/FiguresBingo/FiguresBingo";
import AssistantPanel from "./components/AssistantPanel";

// Campos que edita esta pantalla. No se envía nada más (por ejemplo el
// historial de balotas o la figura), para no pisar el estado de una partida.
const EDITABLE_FIELDS = ["name", "dimensions", "positions_disabled", "bingo_values", "bingo_appearance"];

const pickEditable = (bingo) =>
  structuredClone(Object.fromEntries(EDITABLE_FIELDS.map((k) => [k, bingo[k]])));

// Editor de una sala (/organizador/bingos/:id/editar) o de una plantilla
// (/organizador/plantillas/:id/editar, /organizador/plantillas/nueva).
const CustomizeBingo = ({ isTemplate = false }) => {
  const { bingo, loadBingo, resetBingo, dirty, markSaved, patchSaved } = useContext(NewBingoContext);
  const { showLoading, hideLoading } = useLoading();
  const { bingoId } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  // Conversación con el asistente que empezó en "Nuevo bingo" (si se creó con IA).
  const assistantStart = useLocation().state?.assistant;
  const isNew = !bingoId;
  // Recién creado desde el panel: se muestra una bienvenida con los siguientes pasos.
  const justCreated = !isTemplate && searchParams.get("nuevo") === "1";
  const dismissWelcome = () => setSearchParams({}, { replace: true });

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
      return false;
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
        return true;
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
      loadBingo({
        ...bingo,
        ...payload,
        bingo_values: saved?.data?.bingo_values || payload.bingo_values,
      });
      // Al cambiar el tamaño el servidor reemplaza la figura por la del tamaño nuevo (o ninguna).
      // La respuesta trae solo su id: se pide la figura para mostrar su nombre.
      if (!isTemplate && saved?.data) {
        const savedFigure = saved.data.bingo_figure ? String(saved.data.bingo_figure) : null;
        if (savedFigure !== figureId(bingo.bingo_figure)) {
          patchSaved({ bingo_figure: savedFigure && (await bingoFigureServices.getFigureById(savedFigure).catch(() => null)) });
        }
      }
      const playing = !isTemplate && saved?.data?.history_of_ballots?.length > 0;
      notify(
        "green",
        playing
          ? "Cambios guardados. Si cambiaste el cartón o las balotas, los jugadores recibirán cartones nuevos al reiniciar el bingo."
          : "Cambios guardados",
        playing ? 7000 : undefined
      );
      return true;
    } catch (error) {
      console.error("Error al guardar el bingo", error);
      notify("red", "No se pudieron guardar los cambios. Intenta de nuevo.");
      return false;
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

  // Ir a jugar: guarda antes lo pendiente (nadie pierde cambios por no ver el botón Guardar)
  // y avisa si faltan balotas o figura.
  const handlePlay = async () => {
    const needed = playableCells(bingo);
    const count = bingo.bingo_values?.length || 0;
    if (count < needed) {
      setSection("valores");
      if (
        !window.confirm(
          `Tu bingo tiene ${count} balotas y cada cartón necesita ${needed}: algunas casillas quedarán vacías. ¿Ir a jugar de todas formas?`
        )
      ) {
        return;
      }
    }
    if (dirty && !(await handleSave())) return;
    navigate(`/organizador/bingos/${bingoId}/jugar`);
  };

  const values = bingo.bingo_values?.length || 0;
  const freeCells = bingo.positions_disabled?.length || 0;
  const missingValues = values < playableCells(bingo);
  const figureTitle = typeof bingo.bingo_figure === "object" ? bingo.bingo_figure?.title : "";
  const ready = !missingValues && !!figureTitle;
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
      summary: hasCustomLook ? "Personalizada" : "Opcional",
      icon: PaintBrushIcon,
      optional: true,
    },
    {
      id: "figuras",
      label: "Figuras",
      summary: isTemplate ? "Opcional" : figureTitle || "Sin figura",
      icon: TrophyIcon,
      optional: isTemplate,
      warn: !isTemplate && !figureTitle,
    },
  ];
  const stepIndex = sections.findIndex((s) => s.id === section);
  const prevStep = sections[stepIndex - 1];
  const nextStep = sections[stepIndex + 1];
  const goTo = (id) => {
    setSection(id);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-gray-50">
      <CustomBingoViewHeader
        name={bingo.name}
        isTemplate={isTemplate}
        isNew={isNew}
        saving={saving}
        dirty={dirty}
        onSave={handleSave}
        onDelete={handleDelete}
        onPlay={handlePlay}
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
          <>
          {justCreated && (
            <div className="mb-6 flex items-start gap-4 rounded-2xl border border-green-200 bg-green-50 p-5 text-green-900">
              <CheckCircleIcon className="mt-0.5 h-7 w-7 shrink-0 text-green-600" />
              <div className="min-w-0 flex-1">
                <p className="text-lg font-bold">
                  {ready ? "¡Tu bingo está listo para jugar!" : "¡Tu bingo está creado!"}
                </p>
                <p className="mt-1 text-sm">
                  {ready
                    ? `Ya tiene ${values} balotas y se gana con «${figureTitle}». Puedes ir directo a jugar, o recorrer los pasos de la izquierda para cambiar el diseño, las balotas o la figura.`
                    : missingValues
                      ? "Sigue los pasos de la izquierda. Lo único obligatorio es agregar las balotas (paso 2); el resto es opcional."
                      : "Elige con qué figura se gana en el paso 4 y ya puedes jugar."}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {ready ? (
                    <button
                      type="button"
                      onClick={handlePlay}
                      className="flex items-center gap-1.5 rounded-xl bg-green-600 px-4 py-2 text-sm font-semibold text-white hover:bg-green-500"
                    >
                      <PlayIcon className="h-4 w-4" /> Ir a jugar
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => goTo(missingValues ? "valores" : "figuras")}
                      className="flex items-center gap-1.5 rounded-xl bg-green-600 px-4 py-2 text-sm font-semibold text-white hover:bg-green-500"
                    >
                      {missingValues ? "Agregar balotas" : "Elegir figura"} <ArrowRightIcon className="h-4 w-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => goTo("apariencia")}
                    className="rounded-xl border border-green-300 bg-white px-4 py-2 text-sm font-semibold text-green-800 hover:bg-green-100"
                  >
                    Personalizar el diseño
                  </button>
                </div>
              </div>
              <button
                type="button"
                onClick={dismissWelcome}
                aria-label="Cerrar"
                className="rounded-lg p-1.5 text-green-700 hover:bg-green-100"
              >
                <XMarkIcon className="h-5 w-5" />
              </button>
            </div>
          )}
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
              {section === "figuras" && <FiguresBingo isTemplate={isTemplate} bingoId={bingoId} />}

              {/* Navegación paso a paso */}
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 pt-5">
                {prevStep ? (
                  <button
                    type="button"
                    onClick={() => goTo(prevStep.id)}
                    className="flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-200"
                  >
                    <ArrowLeftIcon className="h-4 w-4" /> {prevStep.label}
                  </button>
                ) : (
                  <span />
                )}
                {nextStep ? (
                  <button
                    type="button"
                    onClick={() => goTo(nextStep.id)}
                    className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
                  >
                    Siguiente: {nextStep.label}
                    {nextStep.optional && <span className="font-normal text-indigo-200">(opcional)</span>}
                    <ArrowRightIcon className="h-4 w-4" />
                  </button>
                ) : isTemplate || isNew ? (
                  <button
                    type="button"
                    onClick={handleSave}
                    disabled={saving || (!isNew && !dirty)}
                    className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
                  >
                    <CheckCircleIcon className="h-4 w-4" />
                    {isNew ? "Crear plantilla" : dirty ? "Guardar plantilla" : "Plantilla guardada"}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handlePlay}
                    disabled={saving}
                    className="flex items-center gap-1.5 rounded-xl bg-green-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-green-500 disabled:opacity-50"
                  >
                    <PlayIcon className="h-4 w-4" />
                    {dirty ? "Guardar e ir a jugar" : "Ir a jugar"}
                  </button>
                )}
              </div>
            </div>
          </div>
          <AssistantPanel
            key={bingoId || "nueva"}
            isTemplate={isTemplate}
            bingoId={bingoId}
            initialMessages={assistantStart}
          />
          </>
        )}
      </div>
    </div>
  );
};

export default CustomizeBingo;
