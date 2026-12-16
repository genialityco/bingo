import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Dialog, DialogBody, Menu, MenuHandler, MenuList, MenuItem } from "@material-tailwind/react";
import {
  PlusIcon,
  PlayIcon,
  PencilSquareIcon,
  EllipsisVerticalIcon,
  ClockIcon,
  ClipboardDocumentIcon,
  CheckIcon,
  DocumentDuplicateIcon,
  TrashIcon,
  PlayCircleIcon,
  StarIcon,
  WrenchScrewdriverIcon,
  SparklesIcon,
} from "@heroicons/react/24/solid";
import bingoServices from "../../services/bingoService";
import bingoTemplateServices from "../../services/bingoTemplateService";
import bingoFigureServices from "../../services/bingoFigureServices";
import { CardPreview } from "../../components/Bingo/CardPreview";
import { classicGame } from "../customizeBingoView/editorUtils";
import assistantService from "../../services/assistantService";
import { ASSISTANT_EXAMPLES, applyAssistantPatch, toAssistantDraft } from "../customizeBingoView/assistantDraft";
import { useAuth } from "../../context/AuthContext";
import { useLoading } from "../../context/LoadingContext";

// Campos de una plantilla que no se copian a una sala nueva.
const NON_COPYABLE = ["_id", "__v", "creator_id", "is_public", "is_template", "created_at", "updated_at"];

function copyForNew(source, overrides) {
  const copy = { ...source };
  NON_COPYABLE.forEach((k) => delete copy[k]);
  if (copy.bingo_figure?._id) copy.bingo_figure = copy.bingo_figure._id;
  return { ...copy, ...overrides };
}

// Figura con la que se gana si el organizador no elige otra: "Cartón lleno" del
// catálogo en el tamaño del cartón. Sin figura nadie podría ganar.
async function defaultFigureId(dimensions) {
  try {
    const figures = ((await bingoFigureServices.getAllFigures()) || []).filter(
      (f) => f.format === dimensions && !f.creator_id
    );
    return (figures.find((f) => f.title?.startsWith("Cartón lleno")) || figures[0])?._id || null;
  } catch {
    return null;
  }
}

// Puntos de partida de un bingo nuevo.
const START_CLASSIC = { kind: "classic" };
const START_BLANK = { kind: "blank" };

const formatDate = (d) =>
  d ? new Date(d).toLocaleDateString("es", { day: "numeric", month: "short", year: "numeric" }) : "";

// /organizador — Panel del organizador: sus salas y sus plantillas.
export const OrganizerDashboard = () => {
  const navigate = useNavigate();
  const { user, userName } = useAuth();
  const { showLoading, hideLoading } = useLoading();

  const [bingos, setBingos] = useState(null);
  const [templates, setTemplates] = useState(null);
  const [error, setError] = useState("");
  const [templateTab, setTemplateTab] = useState("mine");
  const [createFrom, setCreateFrom] = useState(undefined); // undefined = cerrado, null = en blanco
  const [toDelete, setToDelete] = useState(null);

  const load = useCallback(async () => {
    setError("");
    try {
      const [b, t] = await Promise.all([
        bingoServices.getAllBingos(showLoading, hideLoading),
        bingoTemplateServices.listAllTemplates(showLoading, hideLoading),
      ]);
      setBingos(b || []);
      setTemplates(t?.data || []);
    } catch {
      setError("No pudimos cargar tus bingos. Revisa tu conexión e inténtalo de nuevo.");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const myTemplates = (templates || []).filter((t) => t.creator_id === user.uid);
  const catalog = (templates || []).filter((t) => t.is_public && t.creator_id !== user.uid);
  const shownTemplates = templateTab === "mine" ? myTemplates : catalog;

  // start: START_CLASSIC, START_BLANK, { kind: "template", template } o { kind: "ai", description }.
  const createBingo = async (name, start) => {
    if (start.kind === "ai") return createWithAssistant(name, start.description);
    const base =
      start.kind === "template"
        ? copyForNew(start.template, { history_of_ballots: [] })
        : start.kind === "classic"
          ? classicGame()
          : { dimensions: "5x5", bingo_values: [], positions_disabled: [] };
    const payload = { ...base, name, capacity: 100 };
    if (!payload.bingo_figure) {
      const figure = await defaultFigureId(payload.dimensions);
      if (figure) payload.bingo_figure = figure;
    }
    const created = await bingoServices.createBingo(payload, showLoading, hideLoading);
    navigate(`/organizador/bingos/${created._id}/editar?nuevo=1`);
  };

  // La IA arma la configuración a partir de la descripción; el bingo se crea con ella
  // y el editor abre el chat para seguir ajustando.
  const createWithAssistant = async (name, description) => {
    const empty = { name, dimensions: "5x5", bingo_values: [], positions_disabled: [], bingo_appearance: {} };
    const { reply, patch, changes } = await assistantService.chat({
      message: `Quiero crear un bingo llamado «${name}». ${description}`,
      history: [],
      draft: toAssistantDraft(empty),
    });
    const { figure_id: figure, ...rest } = patch || {};
    const payload = { ...applyAssistantPatch(empty, rest), capacity: 100 };
    payload.bingo_figure = figure || (await defaultFigureId(payload.dimensions)) || undefined;
    const created = await bingoServices.createBingo(payload, showLoading, hideLoading);
    navigate(`/organizador/bingos/${created._id}/editar?nuevo=1`, {
      state: {
        assistant: [
          { role: "user", text: description },
          { role: "model", text: reply, changes },
        ],
      },
    });
  };

  const saveAsTemplate = async (bingo) => {
    try {
      await bingoTemplateServices.createTemplate(
        copyForNew(bingo, {
          name: `${bingo.name} (plantilla)`,
          history_of_ballots: [],
          bingo_code: undefined,
        })
      );
      setTemplateTab("mine");
      await load();
    } catch {
      setError("No se pudo guardar como plantilla.");
    }
  };

  const confirmDelete = async () => {
    const { kind, item } = toDelete;
    setToDelete(null);
    try {
      if (kind === "bingo") await bingoServices.deleteBingo(item._id, showLoading, hideLoading);
      else await bingoTemplateServices.deleteTemplate(item._id);
      await load();
    } catch {
      setError("No se pudo eliminar. Inténtalo de nuevo.");
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-gray-50">
      <div className="mx-auto max-w-6xl px-4 py-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Hola, {userName || "organizador"}</h1>
            <p className="text-gray-600">Crea, configura y dirige tus bingos.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/prueba"
              className="flex items-center gap-2 rounded-xl px-4 py-3 font-semibold text-gray-700 hover:bg-gray-200"
              title="Una partida automática para ver lo que viven tus jugadores"
            >
              <PlayCircleIcon className="h-5 w-5 text-amber-500" />
              Probar como jugador
            </Link>
            <button
              onClick={() => setCreateFrom(null)}
              className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 font-semibold text-white shadow-lg shadow-indigo-600/30 hover:bg-indigo-500"
            >
              <PlusIcon className="h-5 w-5" />
              Nuevo bingo
            </button>
          </div>
        </div>

        {error && (
          <p role="alert" className="mt-6 rounded-lg bg-red-50 px-4 py-3 text-red-700">
            {error}{" "}
            <button onClick={load} className="font-semibold underline">
              Reintentar
            </button>
          </p>
        )}

        {/* --- Mis bingos --- */}
        <section className="mt-10">
          <h2 className="text-xl font-bold text-gray-900">Mis bingos</h2>
          {bingos === null ? (
            <SkeletonGrid />
          ) : bingos.length === 0 ? (
            <EmptyState
              title="Aún no tienes bingos"
              text="En un minuto tienes uno listo para jugar: elige el bingo clásico o una plantilla y comparte el código con tus jugadores."
              action={
                <button
                  onClick={() => setCreateFrom(null)}
                  className="rounded-xl bg-indigo-600 px-5 py-2.5 font-semibold text-white hover:bg-indigo-500"
                >
                  Crear mi primer bingo
                </button>
              }
            />
          ) : (
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {bingos.map((bingo) => (
                <BingoCard
                  key={bingo._id}
                  bingo={bingo}
                  onSaveAsTemplate={() => saveAsTemplate(bingo)}
                  onDelete={() => setToDelete({ kind: "bingo", item: bingo })}
                />
              ))}
            </div>
          )}
        </section>

        {/* --- Plantillas --- */}
        <section className="mt-12">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-bold text-gray-900">Plantillas</h2>
            <Link
              to="/organizador/plantillas/nueva"
              className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold text-indigo-600 hover:bg-indigo-50"
            >
              <PlusIcon className="h-4 w-4" />
              Nueva plantilla
            </Link>
          </div>
          <div role="tablist" className="mt-3 inline-flex rounded-xl bg-gray-200 p-1">
            {[
              ["mine", `Mis plantillas (${myTemplates.length})`],
              ["catalog", `Catálogo (${catalog.length})`],
            ].map(([key, label]) => (
              <button
                key={key}
                role="tab"
                aria-selected={templateTab === key}
                onClick={() => setTemplateTab(key)}
                className={`rounded-lg px-4 py-1.5 text-sm font-semibold transition ${
                  templateTab === key ? "bg-white text-gray-900 shadow" : "text-gray-600 hover:text-gray-900"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {templates === null ? (
            <SkeletonGrid />
          ) : shownTemplates.length === 0 ? (
            <EmptyState
              title={templateTab === "mine" ? "No tienes plantillas" : "El catálogo está vacío"}
              text={
                templateTab === "mine"
                  ? "Guarda uno de tus bingos como plantilla para reutilizar su diseño."
                  : "Pronto habrá plantillas listas para usar."
              }
            />
          ) : (
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {shownTemplates.map((template) => (
                <TemplateCard
                  key={template._id}
                  template={template}
                  editable={template.creator_id === user.uid}
                  onUse={() => setCreateFrom(template)}
                  onDelete={() => setToDelete({ kind: "template", item: template })}
                />
              ))}
            </div>
          )}
        </section>
      </div>

      <CreateBingoDialog
        open={createFrom !== undefined}
        initialTemplate={createFrom}
        templates={[...myTemplates, ...catalog]}
        onClose={() => setCreateFrom(undefined)}
        onCreate={createBingo}
      />

      <Dialog open={!!toDelete} size="xs" handler={() => setToDelete(null)}>
        <DialogBody className="p-6">
          <h2 className="text-lg font-bold text-gray-900">
            ¿Eliminar {toDelete?.kind === "bingo" ? "el bingo" : "la plantilla"} «{toDelete?.item.name}»?
          </h2>
          <p className="mt-2 text-sm text-gray-600">Esta acción no se puede deshacer.</p>
          <div className="mt-6 flex justify-end gap-3">
            <button
              onClick={() => setToDelete(null)}
              className="rounded-xl border border-gray-300 px-4 py-2 font-semibold text-gray-700 hover:bg-gray-50"
            >
              Cancelar
            </button>
            <button
              onClick={confirmDelete}
              className="rounded-xl bg-red-600 px-4 py-2 font-semibold text-white hover:bg-red-500"
            >
              Eliminar
            </button>
          </div>
        </DialogBody>
      </Dialog>
    </div>
  );
};

function BingoCard({ bingo, onSaveAsTemplate, onDelete }) {
  const navigate = useNavigate();
  const [copied, setCopied] = useState(false);
  const drawn = bingo.history_of_ballots?.length || 0;
  const status = bingo.end_time && new Date(bingo.end_time) > new Date(bingo.start_time)
    ? ["Terminado", "bg-gray-100 text-gray-600"]
    : drawn > 0
      ? ["En juego", "bg-green-100 text-green-700"]
      : ["Sin empezar", "bg-amber-100 text-amber-700"];

  const copyCode = async () => {
    await navigator.clipboard.writeText(bingo.bingo_code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <article className="flex flex-col rounded-2xl bg-white p-5 shadow-sm ring-1 ring-gray-200">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate text-lg font-bold text-gray-900">{bingo.name}</h3>
          <p className="text-xs text-gray-500">Creado el {formatDate(bingo.created_at || bingo.start_time)}</p>
        </div>
        <Menu placement="bottom-end">
          <MenuHandler>
            <button aria-label={`Más opciones de ${bingo.name}`} className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100">
              <EllipsisVerticalIcon className="h-5 w-5" />
            </button>
          </MenuHandler>
          <MenuList>
            <MenuItem
              onClick={() => navigate(`/organizador/bingos/${bingo._id}/historial`)}
              className="flex items-center gap-2"
            >
              <ClockIcon className="h-4 w-4" /> Histórico de partidas
            </MenuItem>
            <MenuItem onClick={onSaveAsTemplate} className="flex items-center gap-2">
              <DocumentDuplicateIcon className="h-4 w-4" /> Guardar como plantilla
            </MenuItem>
            <MenuItem onClick={onDelete} className="flex items-center gap-2 text-red-600">
              <TrashIcon className="h-4 w-4" /> Eliminar
            </MenuItem>
          </MenuList>
        </Menu>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
        <span className={`rounded-full px-2.5 py-1 font-semibold ${status[1]}`}>{status[0]}</span>
        <span className="rounded-full bg-gray-100 px-2.5 py-1 text-gray-600">
          {bingo.dimensions} · {bingo.bingo_values?.length || 0} valores
        </span>
        {drawn > 0 && (
          <span className="rounded-full bg-gray-100 px-2.5 py-1 text-gray-600">{drawn} balotas</span>
        )}
      </div>

      <button
        onClick={copyCode}
        className="mt-4 flex items-center justify-between rounded-xl bg-gray-50 px-3 py-2 text-left hover:bg-gray-100"
        aria-label={`Copiar código ${bingo.bingo_code}`}
      >
        <span>
          <span className="block text-[11px] uppercase tracking-wide text-gray-500">Código de sala</span>
          <span className="font-mono text-lg font-bold tracking-widest text-gray-900">{bingo.bingo_code}</span>
        </span>
        {copied ? (
          <CheckIcon className="h-5 w-5 text-green-600" />
        ) : (
          <ClipboardDocumentIcon className="h-5 w-5 text-gray-400" />
        )}
      </button>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <Link
          to={`/organizador/bingos/${bingo._id}/editar`}
          className="flex items-center justify-center gap-1.5 rounded-xl border border-gray-300 px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"
        >
          <PencilSquareIcon className="h-4 w-4" /> Configurar
        </Link>
        <Link
          to={`/organizador/bingos/${bingo._id}/jugar`}
          className="flex items-center justify-center gap-1.5 rounded-xl bg-green-600 px-3 py-2 text-sm font-semibold text-white hover:bg-green-500"
        >
          <PlayIcon className="h-4 w-4" /> Jugar
        </Link>
      </div>
    </article>
  );
}

function TemplateCard({ template, editable, onUse, onDelete }) {
  return (
    <article className="flex flex-col rounded-2xl bg-white p-5 shadow-sm ring-1 ring-gray-200">
      <div className="flex items-start gap-4">
        <CardPreview bingo={template} className="w-24 shrink-0" />
        <div className="min-w-0">
          <h3 className="font-bold text-gray-900">{template.name}</h3>
          <p className="text-xs text-gray-500">
            {template.dimensions} · {template.bingo_values?.length || 0} balotas
            {!editable && " · Catálogo"}
          </p>
          {template.rules && <p className="mt-1 line-clamp-3 text-xs text-gray-600">{template.rules}</p>}
        </div>
      </div>
      <div className={`mt-4 grid gap-2 ${editable ? "grid-cols-3" : "grid-cols-1"}`}>
        <button
          onClick={onUse}
          className="rounded-xl bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
        >
          Usar
        </button>
        {editable && (
          <>
            <Link
              to={`/organizador/plantillas/${template._id}/editar`}
              className="rounded-xl border border-gray-300 px-3 py-2 text-center text-sm font-semibold text-gray-700 hover:bg-gray-50"
            >
              Editar
            </Link>
            <button
              onClick={onDelete}
              className="rounded-xl border border-gray-300 px-3 py-2 text-sm font-semibold text-red-600 hover:bg-red-50"
            >
              Eliminar
            </button>
          </>
        )}
      </div>
    </article>
  );
}

// Crear un bingo: nombre + punto de partida, con vista previa del cartón.
// El bingo clásico (recomendado) queda listo para jugar sin configurar nada.
function CreateBingoDialog({ open, initialTemplate, templates, onClose, onCreate }) {
  const [name, setName] = useState("");
  const [choice, setChoice] = useState("classic"); // "classic" | "ai" | "blank" | id de plantilla
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const classic = useMemo(() => classicGame(), []);

  useEffect(() => {
    if (open) {
      setName("");
      setError("");
      setSubmitting(false);
      setChoice(initialTemplate?._id || "classic");
      setDescription("");
    }
  }, [open, initialTemplate]);

  const submit = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Ponle un nombre a tu bingo.");
      return;
    }
    if (choice === "ai" && description.trim().length < 10) {
      setError("Cuéntale a la IA un poco más de cómo quieres tu bingo.");
      return;
    }
    const template = templates.find((t) => t._id === choice);
    const start = template
      ? { kind: "template", template }
      : choice === "ai"
        ? { kind: "ai", description: description.trim() }
        : choice === "blank"
          ? START_BLANK
          : START_CLASSIC;
    setSubmitting(true);
    try {
      await onCreate(name.trim(), start);
    } catch (e) {
      setError(
        choice === "ai"
          ? `${e?.message || "La IA no pudo armar tu bingo."} Puedes intentarlo de nuevo o elegir otra opción.`
          : "No se pudo crear el bingo. Inténtalo de nuevo."
      );
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} size="lg" handler={onClose} className="max-h-[92vh] overflow-y-auto">
      <DialogBody className="p-6">
        <form onSubmit={submit} className="flex flex-col gap-5">
          <div>
            <h2 className="text-xl font-bold text-gray-900">Nuevo bingo</h2>
            <p className="text-sm text-gray-600">Dos pasos: ponle un nombre y elige cómo empezar. Todo se puede cambiar después.</p>
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="new-bingo-name" className="text-sm font-semibold text-gray-800">
              1. Nombre del bingo
            </label>
            <input
              id="new-bingo-name"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError("");
              }}
              maxLength={80}
              autoFocus
              placeholder="Ej.: Bingo navideño de la oficina"
              className="rounded-xl border border-gray-300 px-4 py-2.5 focus:border-indigo-600 focus:ring-indigo-600"
            />
          </div>
          <fieldset>
            <legend className="mb-2 text-sm font-semibold text-gray-800">2. ¿Cómo quieres empezar?</legend>
            <div className="grid max-h-[46vh] gap-3 overflow-y-auto p-1 sm:grid-cols-2">
              <StartOption
                checked={choice === "ai"}
                onChange={() => setChoice("ai")}
                title="Descríbelo y la IA lo arma"
                detail="Cuéntale con tus palabras qué bingo quieres: tema, tamaño, estilo. Luego puedes seguir pidiéndole cambios."
                badge="Nuevo"
                preview={
                  <span className="flex h-20 w-20 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-600 to-fuchsia-600 text-white">
                    <SparklesIcon className="h-9 w-9" />
                  </span>
                }
              />
              <StartOption
                checked={choice === "classic"}
                onChange={() => setChoice("classic")}
                title="Bingo clásico"
                detail="Listo para jugar: cartón 5x5, 75 balotas B-I-N-G-O y el centro libre."
                badge="Recomendado"
                preview={<CardPreview bingo={classic} className="w-20" />}
              />
              {templates.map((t) => (
                <StartOption
                  key={t._id}
                  checked={choice === t._id}
                  onChange={() => setChoice(t._id)}
                  title={t.name}
                  detail={t.rules || `${t.dimensions} · ${t.bingo_values?.length || 0} balotas${t.is_public ? " · Catálogo" : ""}`}
                  preview={<CardPreview bingo={t} className="w-20" />}
                />
              ))}
              <StartOption
                checked={choice === "blank"}
                onChange={() => setChoice("blank")}
                title="Desde cero"
                detail="Para quien quiere armar todo: tamaño, balotas, textos o imágenes."
                preview={
                  <span className="flex h-20 w-20 items-center justify-center rounded-lg border-2 border-dashed border-gray-300 text-gray-400">
                    <WrenchScrewdriverIcon className="h-7 w-7" />
                  </span>
                }
              />
            </div>
          </fieldset>
          {choice === "ai" && (
            <div className="flex flex-col gap-1.5">
              <label htmlFor="new-bingo-description" className="text-sm font-semibold text-gray-800">
                3. ¿Cómo quieres tu bingo?
              </label>
              <textarea
                id="new-bingo-description"
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  if (error) setError("");
                }}
                rows={3}
                maxLength={1500}
                placeholder={`Ej.: ${ASSISTANT_EXAMPLES[0]}`}
                className="rounded-xl border border-gray-300 px-4 py-2.5 text-sm focus:border-indigo-600 focus:ring-indigo-600"
              />
              <div className="flex flex-wrap gap-1.5">
                {ASSISTANT_EXAMPLES.slice(1).map((example) => (
                  <button
                    key={example}
                    type="button"
                    onClick={() => setDescription(example)}
                    className="rounded-full bg-indigo-50 px-3 py-1 text-xs text-indigo-800 hover:bg-indigo-100"
                  >
                    {example}
                  </button>
                ))}
              </div>
            </div>
          )}
          {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-gray-300 px-4 py-2.5 font-semibold text-gray-700 hover:bg-gray-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-indigo-600 px-5 py-2.5 font-semibold text-white hover:bg-indigo-500 disabled:opacity-60"
            >
              {submitting ? (choice === "ai" ? "La IA está armando tu bingo (unos segundos)…" : "Creando…") : "Crear bingo"}
            </button>
          </div>
        </form>
      </DialogBody>
    </Dialog>
  );
}

function StartOption({ checked, onChange, title, detail, badge, preview }) {
  return (
    <label
      className={`relative flex cursor-pointer items-center gap-3 rounded-xl border-2 p-3 transition focus-within:ring-2 focus-within:ring-indigo-300 ${
        checked ? "border-indigo-600 bg-indigo-50" : "border-gray-200 hover:border-gray-300 hover:bg-gray-50"
      }`}
    >
      <input type="radio" name="start-from" checked={checked} onChange={onChange} className="sr-only" />
      <span className="shrink-0">{preview}</span>
      <span className="min-w-0">
        {badge && (
          <span className="mb-1 inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
            <StarIcon className="h-3 w-3" /> {badge}
          </span>
        )}
        <span className="block font-semibold text-gray-900">{title}</span>
        <span className="line-clamp-3 block text-xs text-gray-600">{detail}</span>
      </span>
      {checked && <CheckIcon className="absolute right-2 top-2 h-5 w-5 text-indigo-600" />}
    </label>
  );
}

const SkeletonGrid = () => (
  <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
    {[0, 1, 2].map((i) => (
      <div key={i} className="h-48 animate-pulse rounded-2xl bg-gray-200" />
    ))}
  </div>
);

const EmptyState = ({ title, text, action }) => (
  <div className="mt-4 flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-gray-300 bg-white px-6 py-10 text-center">
    <p className="text-lg font-semibold text-gray-900">{title}</p>
    <p className="max-w-md text-gray-600">{text}</p>
    {action}
  </div>
);
