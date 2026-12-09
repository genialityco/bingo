import { Link } from "react-router-dom";
import {
  ArrowLeftIcon,
  PlayIcon,
  TrashIcon,
  CheckIcon,
} from "@heroicons/react/24/solid";

// Encabezado del editor: volver al panel, título y acciones.
// - Sala: Guardar, Jugar y Eliminar.
// - Plantilla existente: Guardar y Eliminar.
// - Plantilla nueva: Crear plantilla.
export const CustomBingoViewHeader = ({
  name,
  isTemplate,
  isNew,
  bingoId,
  saving,
  onSave,
  onDelete,
}) => {
  const kind = isTemplate ? "plantilla" : "bingo";

  const confirmDelete = () => {
    if (window.confirm(`¿Eliminar ${isTemplate ? "la plantilla" : "el bingo"} «${name || "sin nombre"}»? No se puede deshacer.`)) {
      onDelete();
    }
  };

  return (
    <div className="w-full max-w-6xl px-4">
      <Link
        to="/organizador"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-gray-600 hover:text-gray-900"
      >
        <ArrowLeftIcon className="h-4 w-4" />
        Mis bingos
      </Link>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">
            {isNew ? `Nueva ${kind}` : `Configurar ${kind}`}
          </p>
          <h1 className="truncate text-2xl font-bold text-gray-900">{name || "Sin nombre"}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!isNew && (
            <button
              onClick={confirmDelete}
              className="flex items-center gap-1.5 rounded-xl border border-gray-300 px-4 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50"
            >
              <TrashIcon className="h-4 w-4" /> Eliminar
            </button>
          )}
          <button
            onClick={onSave}
            disabled={saving}
            className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-60"
          >
            <CheckIcon className="h-4 w-4" />
            {saving ? "Guardando…" : isNew ? "Crear plantilla" : "Guardar cambios"}
          </button>
          {!isTemplate && !isNew && (
            <Link
              to={`/organizador/bingos/${bingoId}/jugar`}
              className="flex items-center gap-1.5 rounded-xl bg-green-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-green-500"
            >
              <PlayIcon className="h-4 w-4" /> Jugar
            </Link>
          )}
        </div>
      </div>
    </div>
  );
};
