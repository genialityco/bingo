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
    <div className="sticky top-16 z-30 w-full border-b border-gray-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            to="/organizador"
            onClick={confirmLeave}
            className="rounded-lg p-2 text-gray-600 hover:bg-gray-100 hover:text-gray-900"
            aria-label="Volver a Mis bingos"
          >
            <ArrowLeftIcon className="h-5 w-5" />
          </Link>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">
              {isNew ? `Nueva ${kind}` : `Configurar ${kind}`}
            </p>
            <h1 className="truncate text-xl font-bold text-gray-900">{name || "Sin nombre"}</h1>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!isNew && (
            <span className={`mr-1 text-sm ${dirty ? "text-amber-700" : "text-gray-400"}`}>
              {saving ? "" : dirty ? "Cambios sin guardar" : "Todo guardado"}
            </span>
          )}
          {!isNew && (
            <button
              onClick={confirmDelete}
              className="rounded-xl p-2.5 text-red-600 hover:bg-red-50"
              aria-label={`Eliminar ${kind}`}
              title={`Eliminar ${kind}`}
            >
              <TrashIcon className="h-5 w-5" />
            </button>
          )}
          <button
            onClick={onSave}
            disabled={saving || (!isNew && !dirty)}
            className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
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
              className="flex items-center gap-1.5 rounded-xl bg-green-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-green-500 disabled:opacity-50"
            >
              <PlayIcon className="h-4 w-4" /> {dirty ? "Guardar y jugar" : "Jugar"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
