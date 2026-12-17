import { PhotoIcon } from "@heroicons/react/24/outline";
import { brandImage } from "../../../../utils/brandImages";
import { readImageFile } from "../../editorUtils";

// Fila para elegir, cambiar o quitar una imagen de la apariencia.
const ImageField = ({ label, hint, value, onChange, wide = false }) => {
  const onFile = async (e) => {
    const file = e.target.files?.[0];
    if (file) onChange(await readImageFile(file));
    e.target.value = "";
  };

  return (
    <div className="flex items-center gap-4 py-4 first:pt-0 last:pb-0">
      <div
        className={`flex shrink-0 items-center justify-center overflow-hidden rounded-lg border border-ink-600 bg-ink-900 ${
          wide ? "h-14 w-28" : "h-14 w-14"
        }`}
      >
        {value ? (
          <img src={brandImage(value)} alt="" className="h-full w-full object-cover" />
        ) : (
          <PhotoIcon className="h-6 w-6 text-mist/60" />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-white">{label}</p>
        <p className="text-sm text-mist">{hint}</p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1 sm:flex-row sm:items-center">
        <label className="cursor-pointer rounded-lg border border-ink-500 px-3 py-1.5 text-sm font-semibold text-gray-200 hover:bg-white/5">
          {value ? "Cambiar" : "Subir"}
          <input type="file" accept="image/*" className="hidden" onChange={onFile} />
        </label>
        {value && (
          <button
            type="button"
            onClick={() => onChange("")}
            className="rounded-lg px-2 py-1.5 text-sm font-semibold text-red-300 hover:bg-red-500/10"
          >
            Quitar
          </button>
        )}
      </div>
    </div>
  );
};

export default ImageField;
