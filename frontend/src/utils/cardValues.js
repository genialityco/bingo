// Valores de un cartón según la configuración actual del bingo.
// El cartón guarda una copia de cada valor; la fuente de verdad es
// bingo.bingo_values. Misma lógica que backend/src/utils/cardValues.js.
export const syncCard = (cells, values) => {
  if (!Array.isArray(cells) || !values?.length) return cells;
  const byId = new Map(values.map((v) => [String(v._id), v]));
  return cells.map((cell) => {
    if (!cell || cell.value === "Disabled" || !cell._id) return cell;
    // Si la balota ya no existe pero hay otra con el mismo valor, la casilla pasa a esa.
    const value =
      byId.get(String(cell._id)) ||
      values.find((v) => String(v.carton_value) === String(cell.value) && v.carton_type === cell.type);
    if (!value) return cell;
    return { ...cell, _id: String(value._id), value: value.carton_value, type: value.carton_type };
  });
};
