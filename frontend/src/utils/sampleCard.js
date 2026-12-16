export const sideOf = (dimensions) => parseInt(dimensions?.[0], 10) || 5;

// Cartón de ejemplo de un bingo o plantilla: sus valores en orden, sus casillas
// libres y, si se pide, un par de casillas marcadas.
export const sampleCard = (bingo, { marked = true } = {}) => {
  const side = sideOf(bingo.dimensions);
  const free = new Map((bingo.positions_disabled || []).map((p) => [p.position, p]));
  const values = bingo.bingo_values || [];
  // Con balotas por columnas (B1-B15…), cada casilla toma una de su columna.
  const byPosition = new Map();
  values.forEach((v) =>
    (v.positions || []).forEach((p) => {
      if (!byPosition.has(p)) byPosition.set(p, []);
      byPosition.get(p).push(v);
    })
  );
  const used = new Set();
  const loose = values.filter((v) => !v.positions?.length);
  let next = 0;
  return Array.from({ length: side * side }, (_, i) => {
    if (free.has(i)) {
      return { value: "Disabled", default_image: free.get(i).default_image || null, isMarked: true };
    }
    const v =
      (byPosition.get(i) || []).find((c) => !used.has(c)) ||
      loose[next++ % (loose.length || 1)] ||
      null;
    if (v) used.add(v);
    return {
      value: v ? v.carton_value : String(i + 1),
      type: v ? v.carton_type : "default",
      isMarked: marked && (i === 1 || i === side + 2),
    };
  });
};

