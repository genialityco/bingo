import { ArrowUpTrayIcon } from "@heroicons/react/24/outline";
import { readImageFile } from "../../editorUtils";
import {
  CLASSIC_STAGE_BACKGROUND,
  DEFAULT_STAGE_OVERLAY,
  stageBackgroundStyle,
} from "../../../../utils/stageBackground";
import { SectionCard, SectionTitle } from "./SectionCard";

// Miniatura 16:9 de la pantalla de juego con un fondo dado.
const StageThumb = ({ appearance, children }) => (
  <div className="relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-lg" style={stageBackgroundStyle(appearance)}>
    <span className="h-7 w-7 rounded-full bg-blue-500 shadow-lg ring-4 ring-white/90" />
    <span className="absolute right-1.5 top-1.5 h-[70%] w-[30%] rounded-md bg-white/10 ring-1 ring-white/10" />
    {children}
  </div>
);

// Fondo de la pantalla del anfitrión, la que se comparte en la videollamada.
const StageBackgroundCard = ({ appearance, setField }) => {
  const image = appearance.stage_background || "";
  const overlay = appearance.stage_overlay ?? DEFAULT_STAGE_OVERLAY;
  const isCustom = image && image !== CLASSIC_STAGE_BACKGROUND;

  const options = [
    { id: "dark", label: "Oscuro", value: "" },
    { id: "classic", label: "Lotería", value: CLASSIC_STAGE_BACKGROUND },
  ];

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    if (file) setField("stage_background", await readImageFile(file));
    e.target.value = "";
  };

  const tileClass = (active) =>
    `flex flex-col gap-1.5 rounded-xl border-2 p-1.5 text-left transition ${
      active ? "border-indigo-600 bg-indigo-50" : "border-gray-200 hover:border-gray-300"
    }`;

  return (
    <SectionCard>
      <SectionTitle
        title="Pantalla de juego"
        hint="Fondo de la pantalla del anfitrión, la que compartes en la llamada mientras sacas balotas. Se recomienda una imagen horizontal (16:9)."
      />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {options.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => setField("stage_background", opt.value)}
            aria-pressed={image === opt.value}
            className={tileClass(image === opt.value)}
          >
            <StageThumb appearance={{ stage_background: opt.value, stage_overlay: overlay }} />
            <span className="px-0.5 text-sm font-semibold text-gray-900">{opt.label}</span>
          </button>
        ))}
        <label className={`cursor-pointer ${tileClass(isCustom)}`}>
          {isCustom ? (
            <StageThumb appearance={{ stage_background: image, stage_overlay: overlay }} />
          ) : (
            <div className="flex aspect-video w-full flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-gray-300 bg-gray-50 text-gray-500">
              <ArrowUpTrayIcon className="h-5 w-5" />
            </div>
          )}
          <span className="px-0.5 text-sm font-semibold text-gray-900">
            {isCustom ? "Tu imagen · cambiar" : "Subir imagen"}
          </span>
          <input type="file" accept="image/*" className="hidden" onChange={onFile} />
        </label>
      </div>

      {image && (
        <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-semibold text-gray-900">Oscurecer la imagen</p>
            <p className="text-sm text-gray-500">Más oscuro = balotas y textos más legibles.</p>
          </div>
          <label className="flex items-center gap-3">
            <input
              type="range"
              min={0}
              max={0.9}
              step={0.05}
              value={overlay}
              onChange={(e) => setField("stage_overlay", Number(e.target.value))}
              className="w-40 accent-indigo-600"
            />
            <span className="w-10 text-right text-sm tabular-nums text-gray-600">{Math.round(overlay * 100)}%</span>
          </label>
        </div>
      )}
    </SectionCard>
  );
};

export default StageBackgroundCard;
