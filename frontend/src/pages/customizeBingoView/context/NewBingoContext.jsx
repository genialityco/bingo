import React, { createContext, useCallback, useState } from "react";

export const NewBingoContext = createContext();

// Estado inicial de un bingo o plantilla nuevos.
export const emptyBingo = () => ({
  name: "",
  bingo_appearance: {
    background_color: "",
    background_image: "",
    banner: "",
    footer: "",
    dial_image: "",
  },
  bingo_values: [],
  positions_disabled: [],
  dimensions: "5x5",
});

export const NewBingoContextProvider = (props) => {
  const [bingo, setBingo] = useState(emptyBingo);
  // true cuando hay cambios del organizador sin guardar.
  const [dirty, setDirty] = useState(false);

  // Cambio hecho por el organizador (acepta objeto o función, como setState).
  const updateBingo = useCallback((updatedData) => {
    setBingo(updatedData);
    setDirty(true);
  }, []);

  // Carga desde la API: no cuenta como cambio.
  const loadBingo = useCallback((data) => {
    setBingo({ ...emptyBingo(), ...data });
    setDirty(false);
  }, []);

  // Vuelve al estado vacío (al abrir "Nueva plantilla" después de editar otro bingo).
  const resetBingo = useCallback(() => {
    setBingo(emptyBingo());
    setDirty(false);
  }, []);

  const markSaved = useCallback(() => setDirty(false), []);

  // Campos que ya se guardaron por su cuenta (p. ej. la figura): no cuentan como cambio pendiente.
  const patchSaved = useCallback((fields) => setBingo((prev) => ({ ...prev, ...fields })), []);

  return (
    <NewBingoContext.Provider
      value={{ bingo, updateBingo, loadBingo, resetBingo, dirty, markSaved, patchSaved }}
    >
      {props.children}
    </NewBingoContext.Provider>
  );
};
