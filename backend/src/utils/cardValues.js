// Valores de un cartón según la configuración actual del bingo.
// El cartón guarda una copia de cada valor; la fuente de verdad es
// bingo.bingo_values. Misma lógica que frontend/src/utils/cardValues.js.

const sameValue = (a, b) =>
  String(a.carton_value) === String(b.carton_value) && a.carton_type === b.carton_type;

// Devuelve las casillas con el valor vigente de su balota. Si la balota ya no
// existe pero hay otra con el mismo valor, la casilla pasa a esa.
function syncCard(cells, values) {
  const byId = new Map((values || []).map((v) => [String(v._id), v]));
  return (cells || []).map((cell) => {
    if (!cell || cell.value === "Disabled" || !cell._id) return cell;
    const value =
      byId.get(String(cell._id)) ||
      (values || []).find((v) => sameValue(v, { carton_value: cell.value, carton_type: cell.type }));
    if (!value) return cell;
    return { ...cell, _id: String(value._id), value: value.carton_value, type: value.carton_type };
  });
}

// Al guardar, un valor sin _id que ya existía (p. ej. "Quitar todos" y volver a
// generar los números) conserva su _id: los cartones repartidos lo referencian.
function keepValueIds(incoming, previous) {
  const incomingIds = new Set(incoming.filter((v) => v?._id).map((v) => String(v._id)));
  const free = (previous || []).filter((v) => !incomingIds.has(String(v._id)));
  return incoming.map((value) => {
    if (!value || value._id) return value;
    const i = free.findIndex((old) => sameValue(old, value));
    return i < 0 ? value : { ...value, _id: free.splice(i, 1)[0]._id };
  });
}

module.exports = { syncCard, keepValueIds };
