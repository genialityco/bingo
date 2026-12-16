import { ArrowUpTrayIcon, PhotoIcon, XMarkIcon } from "@heroicons/react/24/outline";
import { readImageFile } from "../../editorUtils";
import {
  CLASSIC_STAGE_BACKGROUND,
  DEFAULT_STAGE_OVERLAY,
  stageBackgroundStyle,
} from "../../../../utils/stageBackground";
import { SectionCard, SectionTitle, Segmented } from "./SectionCard";

const MAX_LOGOS = 3;

// Miniatura 16:9 de la pantalla de juego con un fondo dado (y los logos, si hay).
const StageThumb = ({ appearance, children }) => {
  const logos = (appearance.stage_logos || []).filter(Boolean);
  const left = logos.length === 3 ? [logos[0], logos[2]] : logos.slice(0, 1);
  const right = logos.slice(1, 2);
  const column = (list) => (
    <span className="flex w-[18%] flex-col items-center justify-center gap-1">
      {list.map((src, i) => (
        <img
          key={i}
          src={src}
          alt=""
          className={`max-h-8 max-w-full object-contain ${appearance.stage_logos_plate ? "rounded bg-white p-0.5" : ""}`}
        />
      ))}
    </span>
  );
  return (
  <div className="relative flex aspect-video w-full items-center justify-center gap-[4%] overflow-hidden rounded-lg pr-[32%]" style={stageBackgroundStyle(appearance)}>
    {logos.length > 0 && column(left)}
    <span className="h-7 w-7 shrink-0 rounded-full bg-blue-500 shadow-lg ring-4 ring-white/90" />
    {logos.length > 0 && column(right)}
    <span className="absolute right-1.5 top-1.5 h-[70%] w-[30%] rounded-md bg-white/10 ring-1 ring-white/10" />
    {children}
  </div>
  );
};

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
            <StageThumb appearance={{ ...appearance, stage_background: opt.value, stage_overlay: overlay }} />
            <span className="px-0.5 text-sm font-semibold text-gray-900">{opt.label}</span>
          </button>
        ))}
        <label className={`cursor-pointer ${tileClass(isCustom)}`}>
          {isCustom ? (
            <StageThumb appearance={{ ...appearance, stage_background: image, stage_overlay: overlay }} />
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

      <BrandLogos appearance={appearance} setField={setField} />
    </SectionCard>
  );
};

// Logos de la marca a los lados de la balota actual (hasta 3).
const BrandLogos = ({ appearance, setField }) => {
  const logos = (appearance.stage_logos || []).filter(Boolean);
  const setLogos = (list) => setField("stage_logos", list.filter(Boolean).slice(0, MAX_LOGOS));

  const onFile = (i) => async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const next = [...logos];
    next[i] = await readImageFile(file);
    setLogos(next);
  };

  const slots = Math.min(logos.length + 1, MAX_LOGOS);
  return (
    <div className="mt-6 border-t border-gray-100 pt-5">
      <p className="font-semibold text-gray-900">Logos de la marca</p>
      <p className="text-sm text-gray-500">
        Hasta 3 logos a los lados de la balota (el primero a la izquierda, el segundo a la derecha y el tercero debajo
        del primero). Mejor imágenes PNG con fondo transparente.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        {Array.from({ length: slots }, (_, i) => (
          <span key={i} className="relative">
            <label
              title={logos[i] ? "Cambiar logo" : "Subir logo"}
              className={`flex h-20 w-28 cursor-pointer items-center justify-center overflow-hidden rounded-xl border-2 border-dashed p-2 hover:border-gray-400 ${
                appearance.stage_logos_plate || !logos[i] ? "border-gray-300 bg-gray-50" : "border-gray-700 bg-gray-900"
              }`}
            >
              {logos[i] ? (
                <img src={logos[i]} alt={`Logo ${i + 1}`} className="max-h-full max-w-full object-contain" />
              ) : (
                <span className="flex flex-col items-center gap-1 text-xs text-gray-500">
                  <PhotoIcon className="h-5 w-5" />
                  Logo {i + 1}
                </span>
              )}
              <input type="file" accept="image/*" className="hidden" onChange={onFile(i)} />
            </label>
            {logos[i] && (
              <button
                type="button"
                onClick={() => setLogos(logos.filter((_, j) => j !== i))}
                aria-label={`Quitar logo ${i + 1}`}
                className="absolute -right-1.5 -top-1.5 rounded-full bg-gray-700 p-0.5 text-white hover:bg-red-600"
              >
                <XMarkIcon className="h-3.5 w-3.5" />
              </button>
            )}
          </span>
        ))}
      </div>
      {logos.length > 0 && (
        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-semibold text-gray-900">Fondo de los logos</p>
            <p className="text-sm text-gray-500">Usa la placa blanca si tus logos son oscuros y no se ven.</p>
          </div>
          <Segmented
            size="sm"
            value={appearance.stage_logos_plate ? "plate" : "none"}
            onChange={(v) => setField("stage_logos_plate", v === "plate")}
            options={[
              { id: "none", label: "Transparente" },
              { id: "plate", label: "Placa blanca" },
            ]}
          />
        </div>
      )}
    </div>
  );
};

export default StageBackgroundCard;
