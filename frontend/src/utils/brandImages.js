// Imágenes por defecto del cartón (las sirve el frontend desde public/kinemo; el
// backend guarda estas mismas rutas en models/bingo.js y models/bingoTemplate.js).
const BANNER = "/kinemo/carton-banner.svg";
const FOOTER = "/kinemo/carton-pie.svg";
const FREE_CELL = "/kinemo/isotipo-kinemo.svg";

// Imágenes por defecto de la marca anterior, guardadas en bingos ya creados.
// Las que subió cada organizador no están aquí, así que no se tocan.
const OLD_DEFAULTS = [
  ["bingo%2Fimages%2Fdefault%2FBanner_Bingo.jpg", BANNER],
  ["bingo%2Fimages%2Fdefault%2FFooter_Bingo.jpg", FOOTER],
  ["logos%2FLOGOS%20MAGNETIC-03.png", FREE_CELL],
  ["template%2FbingoHeader.png", BANNER],
  ["template%2FbingoFooter.png", FOOTER],
];

// Cambia una imagen por defecto antigua por la de Kinemo; cualquier otra queda igual.
export const brandImage = (url) =>
  (typeof url === "string" && OLD_DEFAULTS.find(([old]) => url.includes(old))?.[1]) || url;
