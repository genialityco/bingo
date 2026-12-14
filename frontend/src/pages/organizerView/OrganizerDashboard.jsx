import { useCallback, useEffect, useState } from "react";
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
  RectangleStackIcon,
} from "@heroicons/react/24/solid";
import bingoServices from "../../services/bingoService";
import bingoTemplateServices from "../../services/bingoTemplateService";
import { useAuth } from "../../context/AuthContext";
import { useLoading } from "../../context/LoadingContext";

// Campos de una plantilla que no se copian a una sala nueva.
const NON_COPYABLE = ["_id", "__v", "creator_id", "is_public", "is_template", "created_at", "updated_at"];

function copyForNew(source, overrides) {
  const copy = { ...source };
  NON_COPYABLE.forEach((k) => delete copy[k]);
  return { ...copy, ...overrides };
}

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

  const createBingo = async (name, template) => {
    const payload = template
      ? copyForNew(template, { name, history_of_ballots: [], capacity: 100 })
      : { name, capacity: 100, dimensions: "5x5", bingo_values: [], positions_disabled: [] };
    const created = await bingoServices.createBingo(payload, showLoading, hideLoading);
    navigate(`/organizador/bingos/${created._id}/editar`);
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
          <button
            onClick={() => setCreateFrom(null)}
            className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 font-semibold text-white shadow-lg shadow-indigo-600/30 hover:bg-indigo-500"
          >
            <PlusIcon className="h-5 w-5" />
            Nuevo bingo
          </button>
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
              text="Crea tu primer bingo desde cero o a partir de una plantilla del catálogo."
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
      <div className="flex items-start gap-3">
        <span className="rounded-xl bg-indigo-50 p-2.5">
          <RectangleStackIcon className="h-5 w-5 text-indigo-600" />
        </span>
        <div className="min-w-0">
          <h3 className="truncate font-bold text-gray-900">{template.name}</h3>
          <p className="text-xs text-gray-500">
            {template.dimensions} · {template.bingo_values?.length || 0} valores
            {!editable && " · Catálogo"}
          </p>
        </div>
      </div>
      <div className={`mt-4 grid gap-2 ${editable ? "grid-cols-3" : "grid-cols-1"}`}>
        <button
          onClick={onUse}
          className={`rounded-xl bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-500 ${editable ? "" : "w-full"}`}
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

// Crear un bingo: nombre + punto de partida (en blanco o una plantilla).
function CreateBingoDialog({ open, initialTemplate, templates, onClose, onCreate }) {
  const [name, setName] = useState("");
  const [templateId, setTemplateId] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setName("");
      setError("");
      setTemplateId(initialTemplate?._id || "");
    }
  }, [open, initialTemplate]);

  const submit = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Ponle un nombre a tu bingo.");
      return;
    }
    setSubmitting(true);
    try {
      await onCreate(name.trim(), templates.find((t) => t._id === templateId) || null);
    } catch {
      setError("No se pudo crear el bingo. Inténtalo de nuevo.");
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} size="sm" handler={onClose}>
      <DialogBody className="p-6">
        <form onSubmit={submit} className="flex flex-col gap-5">
          <div>
            <h2 className="text-xl font-bold text-gray-900">Nuevo bingo</h2>
            <p className="text-sm text-gray-600">Después podrás configurarlo antes de jugar.</p>
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="new-bingo-name" className="text-sm font-medium text-gray-700">
              Nombre
            </label>
            <input
              id="new-bingo-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={80}
              autoFocus
              placeholder="Ej.: Bingo navideño de la oficina"
              className="rounded-xl border border-gray-300 px-4 py-2.5 focus:border-indigo-600 focus:ring-indigo-600"
            />
          </div>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1.5 text-sm font-medium text-gray-700">Empezar desde</legend>
            <div className="max-h-56 overflow-y-auto flex flex-col gap-2 pr-1">
              <StartOption
                checked={templateId === ""}
                onChange={() => setTemplateId("")}
                title="En blanco"
                detail="Cartón de 5x5 sin valores"
              />
              {templates.map((t) => (
                <StartOption
                  key={t._id}
                  checked={templateId === t._id}
                  onChange={() => setTemplateId(t._id)}
                  title={t.name}
                  detail={`${t.dimensions} · ${t.bingo_values?.length || 0} valores${t.is_public ? " · Catálogo" : ""}`}
                />
              ))}
            </div>
          </fieldset>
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
              {submitting ? "Creando…" : "Crear y configurar"}
            </button>
          </div>
        </form>
      </DialogBody>
    </Dialog>
  );
}

function StartOption({ checked, onChange, title, detail }) {
  return (
    <label
      className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 transition ${
        checked ? "border-indigo-600 bg-indigo-50" : "border-gray-200 hover:bg-gray-50"
      }`}
    >
      <input type="radio" name="start-from" checked={checked} onChange={onChange} className="text-indigo-600" />
      <span>
        <span className="block font-semibold text-gray-900">{title}</span>
        <span className="block text-xs text-gray-500">{detail}</span>
      </span>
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
