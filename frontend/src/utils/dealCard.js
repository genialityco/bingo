import { shuffle } from "./AuxiliaryFunctions";

// Reparte un cartón nuevo: casillas libres, luego los valores con casillas fijas
// (p. ej. B1-B15 solo en la columna B) y el resto en casillas al azar.
// No modifica `values` ni `positionsDisabled`.
export const dealCard = (values, positionsDisabled, side) => {
  const size = side * side;
  const card = Array.from({ length: size }, () => ({
    value: null,
    _id: null,
    isMarked: false,
    default_image: null,
    type: null,
  }));

  (positionsDisabled || []).forEach((disabled) => {
    if (disabled.position < 0 || disabled.position >= size) return;
    card[disabled.position] = {
      ...card[disabled.position],
      value: "Disabled",
      default_image: disabled.default_image,
      marked: true,
    };
  });

  const shuffled = shuffle([...(values || [])]);
  const assigned = new Set();
  const place = (pos, value) => {
    card[pos] = { ...card[pos], value: value.carton_value, type: value.carton_type, _id: value._id };
    assigned.add(value.carton_value);
  };

  shuffled
    .filter((value) => value.positions?.length > 0)
    .forEach((value) => {
      value.positions.forEach((pos) => {
        if (pos >= 0 && pos < size && card[pos].value === null && !assigned.has(value.carton_value)) {
          place(pos, value);
        }
      });
    });

  shuffled
    .filter((value) => !value.positions?.length)
    .forEach((value) => {
      if (assigned.has(value.carton_value)) return;
      const free = card.flatMap((cell, index) => (cell.value === null ? index : []));
      if (free.length) place(free[Math.floor(Math.random() * free.length)], value);
    });

  return card;
};
