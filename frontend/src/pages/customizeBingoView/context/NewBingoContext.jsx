import React, { createContext, useState } from "react";

export const NewBingoContext = createContext();

// Estado inicial de un bingo o plantilla nuevos.
const emptyBingo = () => ({
    name: "",
    rules: "",
    creator_id: null,
    bingo_appearance: {
      background_color: "",
      background_image: "",
      banner: "",
      footer: "",
      dial_image: "",
    },
    bingo_values: [
      {
        carton_value: "",
        carton_type: "",
        ballot_value: "",
        ballot_type: "",
        position: [],
      },
    ],
    positions_disabled: [
      {
        position: 0,
        default_image: "",
      },
    ],
    dimensions: "",
});

export const NewBingoContextProvider = (props) => {
  //estado creación de un objeto del carton del bingo personalizado
  const [bingo, setBingo] = useState(emptyBingo);

  // Vuelve al estado vacío (al abrir "Nueva plantilla" después de editar otro bingo).
  const resetBingo = () => setBingo(emptyBingo());

  // Función para modificar el estado del bingo
  const updateBingo = (updatedData) => {
    setBingo(updatedData);
  };

  return (
    <NewBingoContext.Provider value={{ bingo, updateBingo, resetBingo }}>
      {props.children}
    </NewBingoContext.Provider>
  );
};
