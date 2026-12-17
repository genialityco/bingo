// Fondo de la pantalla del anfitrión (/organizador/bingos/:id/jugar) y del jugador (/jugar/:bingoCode).
// bingo_appearance.stage_background: URL de la imagen (vacío = fondo oscuro por defecto).
// bingo_appearance.stage_overlay: cuánto se oscurece la imagen (0 a 0.9).

// Fondo que usaba la pantalla anterior del anfitrión.
export const CLASSIC_STAGE_BACKGROUND =
  "https://ik.imagekit.io/6cx9tc1kx/Imagenes%20App%20Prueba/FONDO%20LOTERIA_Mesa%20de%20trabajo%201.png";

export const DEFAULT_STAGE_OVERLAY = 0.55;

// Fondo de Kinemo: azul noche con resplandor naranja y anillos en la esquina.
const RING = "rgba(255,255,255,.06)";
const DARK_GRADIENT = [
  `repeating-radial-gradient(circle at 100% 0%, transparent 0 118px, ${RING} 119px 120px, transparent 121px)`,
  "radial-gradient(ellipse at 100% 0%, rgba(244,154,50,.16), transparent 50%)",
  "radial-gradient(ellipse at 0% 100%, rgba(45,62,140,.4), transparent 55%)",
].join(", ");

// Estilos del contenedor de la pantalla según la apariencia del bingo.
export const stageBackgroundStyle = (appearance) => {
  const image = appearance?.stage_background;
  if (!image) return { backgroundColor: "#0B0E16", backgroundImage: DARK_GRADIENT };
  const overlay = appearance?.stage_overlay ?? DEFAULT_STAGE_OVERLAY;
  return {
    backgroundColor: "#0B0E16",
    backgroundImage: `linear-gradient(rgba(11,14,22,${overlay}), rgba(11,14,22,${overlay})), url("${image}")`,
    backgroundSize: "cover",
    backgroundPosition: "center",
  };
};
