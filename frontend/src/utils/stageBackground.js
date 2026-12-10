// Fondo de la pantalla del anfitrión (/organizador/bingos/:id/jugar) y del jugador (/jugar/:bingoCode).
// bingo_appearance.stage_background: URL de la imagen (vacío = fondo oscuro por defecto).
// bingo_appearance.stage_overlay: cuánto se oscurece la imagen (0 a 0.9).

// Fondo que usaba la pantalla anterior del anfitrión.
export const CLASSIC_STAGE_BACKGROUND =
  "https://ik.imagekit.io/6cx9tc1kx/Imagenes%20App%20Prueba/FONDO%20LOTERIA_Mesa%20de%20trabajo%201.png";

export const DEFAULT_STAGE_OVERLAY = 0.55;

const DARK_GRADIENT =
  "radial-gradient(ellipse at 20% 0%, rgba(79,70,229,.35), transparent 55%), radial-gradient(ellipse at 90% 100%, rgba(219,39,119,.25), transparent 50%)";

// Estilos del contenedor de la pantalla según la apariencia del bingo.
export const stageBackgroundStyle = (appearance) => {
  const image = appearance?.stage_background;
  if (!image) return { backgroundColor: "#0a0e1f", backgroundImage: DARK_GRADIENT };
  const overlay = appearance?.stage_overlay ?? DEFAULT_STAGE_OVERLAY;
  return {
    backgroundColor: "#0a0e1f",
    backgroundImage: `linear-gradient(rgba(10,14,31,${overlay}), rgba(10,14,31,${overlay})), url("${image}")`,
    backgroundSize: "cover",
    backgroundPosition: "center",
  };
};
