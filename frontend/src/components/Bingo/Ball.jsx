// Balota de bingo: esfera de color con un disco blanco que muestra el valor
// (número, texto o imagen). El color sale del rango del número, como en
// las balotas reales, o de un color estable por balota si no es numérico.
import { ballColor, fitText } from "./ballUtils";

export const Ball = ({ ballot, size = 64, color, placeholder = "?", className = "", style }) => {
  const base = color || ballColor(ballot);
  const isImage = ballot?.ballot_type === "image";
  const text = ballot ? ballot.ballot_value : placeholder;
  const disc = size * (isImage ? 0.78 : 0.7);
  const { fontSize, lines } = fitText(text, disc);

  return (
    <div
      className={`relative shrink-0 select-none rounded-full ${className}`}
      title={isImage ? undefined : String(text)}
      style={{
        width: size,
        height: size,
        background: `radial-gradient(circle at 32% 28%, color-mix(in srgb, ${base} 55%, white) 0%, ${base} 40%, color-mix(in srgb, ${base} 55%, black) 100%)`,
        boxShadow: `inset -${size * 0.06}px -${size * 0.08}px ${size * 0.16}px rgba(0,0,0,.35), 0 ${size * 0.08}px ${size * 0.22}px rgba(0,0,0,.35)`,
        ...style,
      }}
    >
      {/* Disco blanco con el valor */}
      <div
        className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center overflow-hidden rounded-full bg-white"
        style={{
          width: disc,
          height: disc,
          boxShadow: `inset 0 ${size * 0.02}px ${size * 0.05}px rgba(0,0,0,.25)`,
        }}
      >
        {isImage ? (
          <img src={text} alt="" className="h-full w-full object-cover" draggable={false} />
        ) : (
          <span
            className="text-center font-black text-gray-900"
            style={{ fontSize, lineHeight: 1.04, fontVariantNumeric: "tabular-nums lining-nums", whiteSpace: "nowrap" }}
          >
            {lines.map((line, i) => (
              <span key={i} className="block">
                {line}
              </span>
            ))}
          </span>
        )}
      </div>
      {/* Brillo */}
      <div
        className="pointer-events-none absolute rounded-full bg-white/50 blur-[1px]"
        style={{
          width: size * 0.22,
          height: size * 0.12,
          left: size * 0.16,
          top: size * 0.08,
          transform: "rotate(-30deg)",
        }}
      />
    </div>
  );
};
