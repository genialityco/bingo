// Imagen (SVG en data URL) de una figura: casillas que la forman en naranja.
// Mismo dibujo que las figuras del catálogo (backend/scripts/seed-catalog.js).
export const figureImage = (side, indexes) => {
  const cell = 20;
  const gap = 3;
  const total = side * cell + (side + 1) * gap;
  const marked = new Set(indexes);
  let rects = "";
  for (let i = 0; i < side * side; i++) {
    const x = gap + (i % side) * (cell + gap);
    const y = gap + Math.floor(i / side) * (cell + gap);
    const fill = marked.has(i) ? "#F49A32" : "#e5e7eb";
    rects += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3" fill="${fill}"/>`;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}"><rect width="${total}" height="${total}" rx="6" fill="#ffffff"/>${rects}</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
};
