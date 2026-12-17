import { Link } from "react-router-dom";
import {
  ArrowLeftIcon,
  PlayIcon,
  TrashIcon,
  CheckIcon,
} from "@heroicons/react/24/solid";

// Encabezado del editor: volver al panel, título, estado y acciones.
// - Sala: Guardar, Jugar (guarda antes si hay cambios) y Eliminar.
// - Plantilla existente: Guardar y Eliminar.
// - Plantilla nueva: Crear plantilla.
export const CustomBingoViewHeader = ({
  name,
  isTemplate,
  isNew,
  saving,
  dirty,
  onSave,
  onDelete,
  onPlay,
}) => {
  const kind = isTemplate ? "plantilla" : "bingo";

  const confirmDelete = () => {
    if (window.confirm(`¿Eliminar ${isTemplate ? "la plantilla" : "el bingo"} «${name || "sin nombre"}»? No se puede deshacer.`)) {
      onDelete();
    }
  };

  const confirmLeave = (e) => {
    if (dirty && !window.confirm("Tienes cambios sin guardar. ¿Salir de todas formas?")) {
      e.preventDefault();
    }
  };

  return (
    <div className="sticky top-16 z-30 w-full border-b border-ink-600 bg-ink-950/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            to="/organizador"
            onClick={confirmLeave}
            className="rounded-lg p-2 text-mist hover:bg-white/10 hover:text-white"
            aria-label="Volver a Mis bingos"
          >
            <ArrowLeftIcon className="h-5 w-5" />
          </Link>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-brand">
              {isNew ? `Nueva ${kind}` : `Configurar ${kind}`}
            </p>
            <h1 className="truncate text-xl font-bold text-white">{name || "Sin nombre"}</h1>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!isNew && (
            <span className={`mr-1 text-sm ${dirty ? "text-brand" : "text-mist"}`}>
              {saving ? "" : dirty ? "Cambios sin guardar" : "Todo guardado"}
            </span>
          )}
          {!isNew && (
            <button
              onClick={confirmDelete}
              className="rounded-xl p-2.5 text-red-300 hover:bg-red-500/10"
              aria-label={`Eliminar ${kind}`}
              title={`Eliminar ${kind}`}
            >
              <TrashIcon className="h-5 w-5" />
            </button>
          )}
          <button
            onClick={onSave}
            disabled={saving || (!isNew && !dirty)}
            className={
              isTemplate
                ? "k-btn flex gap-1.5 px-4 py-2.5 disabled:opacity-50"
                : "flex items-center gap-1.5 border border-white/45 px-4 py-2.5 font-display text-xs font-bold uppercase text-white transition hover:bg-white hover:text-ink-950 disabled:pointer-events-none disabled:opacity-50"
            }
          >
            <CheckIcon className="h-4 w-4" />
            {saving ? "Guardando…" : isNew ? "Crear plantilla" : "Guardar"}
          </button>
          {!isTemplate && !isNew && (
            <button
              type="button"
              onClick={onPlay}
              disabled={saving}
              title={dirty ? "Guarda los cambios y abre la pantalla de juego" : "Abrir la pantalla de juego"}
              className="k-btn flex gap-1.5 px-4 py-2.5 disabled:opacity-50"
            >
              <PlayIcon className="h-4 w-4" /> {dirty ? "Guardar y jugar" : "Jugar"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
