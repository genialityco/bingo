import { useRef } from "react";
import { fontStyle, withOpacity } from "../../../utils/cardTheme";
import { resolveCodeStyle } from "../../../utils/codeBadge";

const clamp = (v) => Math.min(100, Math.max(0, Math.round(v * 10) / 10));

// Número del cartón con diseño propio, ubicado libremente sobre el cartón.
// Va posicionado respecto a la caja del cartón y medido en cqw, así que queda
// igual a cualquier tamaño. Con onMove (editor) se puede arrastrar.
const CardCodeBadge = ({ appearance, gs, code, onMove }) => {
  const s = resolveCodeStyle(appearance.code_style);
  const image = appearance.code_image;
  const stacked = s.layout === "stacked";
  const grab = useRef(null);

  const onPointerDown = (e) => {
    const box = e.currentTarget.getBoundingClientRect();
    grab.current = { dx: e.clientX - box.left, dy: e.clientY - box.top };
    e.currentTarget.setPointerCapture(e.pointerId);
    e.preventDefault();
  };

  const onPointerMove = (e) => {
    if (!grab.current) return;
    const box = e.currentTarget.getBoundingClientRect();
    const card = e.currentTarget.offsetParent.getBoundingClientRect();
    onMove(
      clamp(((e.clientX - grab.current.dx - card.left) / (card.width - box.width)) * 100),
      clamp(((e.clientY - grab.current.dy - card.top) / (card.height - box.height)) * 100)
    );
  };

  const release = () => {
    grab.current = null;
  };

  const drag = onMove && {
    onPointerDown,
    onPointerMove,
    onPointerUp: release,
    onPointerCancel: release,
    title: "Arrastra para cambiar la ubicación",
  };

  return (
    <div
      {...drag}
      className={`absolute z-10 flex select-none items-center justify-center whitespace-nowrap leading-none ${
        stacked ? "flex-col" : ""
      } ${onMove ? "pointer-events-auto cursor-move touch-none" : "pointer-events-none"}`}
      style={{
        left: `${s.x}%`,
        top: `${s.y}%`,
        // Desplazarlo su propio % lo mantiene siempre dentro del cartón.
        transform: `translate(-${s.x}%, -${s.y}%)`,
        gap: `${s.size * (stacked ? 0.22 : 0.35)}cqw`,
        padding: `${s.size * 0.4}cqw ${s.size * 0.65}cqw`,
        borderRadius: s.radius,
        border: s.border_width ? `${s.border_width}px solid ${s.border_color}` : "none",
        background: image
          ? `url("${image}") center / cover no-repeat`
          : `linear-gradient(120deg, ${withOpacity(s.bg_color, s.bg_opacity)}, ${withOpacity(s.bg_color_2, s.bg_opacity)})`,
      }}
    >
      {s.label && (
        <span
          className="font-semibold"
          style={{ color: s.label_color, fontSize: `${s.size * (stacked ? 0.5 : 0.7)}cqw` }}
        >
          {s.label}
        </span>
      )}
      <span style={{ ...fontStyle(gs), color: s.text_color, fontSize: `${s.size}cqw`, letterSpacing: "0.04em" }}>
        {code || "-----"}
      </span>
    </div>
  );
};

export default CardCodeBadge;
