import { useContext } from "react";
import { NewBingoContext } from "../../context/NewBingoContext";
import { SIZES, GRID_COLS, sideOf, playableCells, isStandardBallot, ballotColumn, letterPositions } from "../../editorUtils";
import { SectionCard, SectionTitle } from "./SectionCard";

// Paso 1: nombre, tamaño del cartón y celdas libres.
const CardSection = ({ nameError }) => {
  const { bingo, updateBingo } = useContext(NewBingoContext);
  const side = sideOf(bingo.dimensions);
  const disabled = (bingo.positions_disabled || []).map((p) => p.position);

  const changeSize = (size) => {
    if (size === bingo.dimensions) return;
    const newSide = sideOf(size);
    // Las balotas con letra (B1, I20…) siguen en su columna; las demás casillas fijas se borran.
    const lostLayout =
      disabled.length > 0 ||
      bingo.bingo_values.some((v) => v.positions?.length > 0 && !(isStandardBallot(v) && ballotColumn(v) >= 0));
    const lostColumns = bingo.bingo_values.some((v) => isStandardBallot(v) && ballotColumn(v) >= newSide);
    const warnings = [
      lostLayout && "se borran las celdas libres y las casillas fijas de las balotas personalizadas",
      lostColumns && `las balotas de las letras que no caben en ${size} (${"BINGO".slice(newSide)}) podrán salir en cualquier columna`,
    ].filter(Boolean);
    if (warnings.length && !window.confirm(`Al cambiar el tamaño ${warnings.join(" y ")}. ¿Continuar?`)) {
      return;
    }
    updateBingo((prev) => ({
      ...prev,
      dimensions: size,
      positions_disabled: [],
      bingo_values: prev.bingo_values.map((v) => ({
        ...v,
        positions: isStandardBallot(v) ? letterPositions(v, newSide) : [],
      })),
    }));
  };

  const toggleCell = (index) => {
    updateBingo((prev) => {
      const current = prev.positions_disabled || [];
      const isFree = current.some((p) => p.position === index);
      return {
        ...prev,
        positions_disabled: isFree
          ? current.filter((p) => p.position !== index)
          : [...current, { position: index, default_image: "" }],
        // Una celda libre no puede ser celda fija de ningún valor. Si deja de ser libre,
        // vuelve a las balotas de su columna (B1, I15…): sin ellas quedaría vacía.
        bingo_values: isFree
          ? prev.bingo_values.map((v) =>
              isStandardBallot(v) &&
              v.positions?.length > 0 &&
              String(v.ballot_value)[0].toUpperCase() === "BINGO"[index % side]
                ? { ...v, positions: [...v.positions, index].sort((a, b) => a - b) }
                : v
            )
          : prev.bingo_values.map((v) => ({
              ...v,
              positions: (v.positions || []).filter((p) => p !== index),
            })),
      };
    });
  };

  return (
    <div className="flex flex-col gap-5">
      <SectionCard>
        <SectionTitle
          title="Nombre"
          hint="Los jugadores lo ven al entrar a la sala."
        />
        <input
          type="text"
          value={bingo.name || ""}
          onChange={(e) => updateBingo((prev) => ({ ...prev, name: e.target.value }))}
          placeholder="Ej.: Bingo de fin de año"
          className={`w-full max-w-lg rounded-xl border px-4 py-2.5 focus:ring-brand ${
            nameError
              ? "border-red-400 focus:border-red-500"
              : "border-ink-500 focus:border-brand"
          }`}
        />
        {nameError && <p className="mt-1.5 text-sm text-red-300">{nameError}</p>}
      </SectionCard>

      <SectionCard>
        <SectionTitle
          title="Tamaño del cartón"
          hint="Cuántas filas y columnas tiene cada cartón."
        />
        <div className="flex flex-wrap gap-3">
          {SIZES.map((size) => {
            const n = sideOf(size);
            const active = bingo.dimensions === size;
            return (
              <button
                key={size}
                type="button"
                onClick={() => changeSize(size)}
                className={`flex items-center gap-3 rounded-xl border-2 px-4 py-3 text-left transition ${
                  active
                    ? "border-brand bg-brand/10"
                    : "border-ink-600 hover:border-mist"
                }`}
              >
                <span className={`grid ${GRID_COLS[n]} gap-0.5`}>
                  {Array.from({ length: n * n }, (_, i) => (
                    <span
                      key={i}
                      className={`h-2 w-2 rounded-[2px] ${active ? "bg-brand" : "bg-ink-500"}`}
                    />
                  ))}
                </span>
                <span>
                  <span className="block font-semibold text-white">{size}</span>
                  <span className="block text-xs text-mist">{n * n} casillas</span>
                </span>
              </button>
            );
          })}
        </div>
      </SectionCard>

      <SectionCard>
        <SectionTitle
          title="Celdas libres"
          hint="Toca una casilla para volverla libre: no lleva valor y cuenta como marcada desde el inicio (como el centro del bingo clásico)."
        />
        <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
          <div className={`grid ${GRID_COLS[side]} w-full max-w-[18rem] gap-1.5 rounded-xl bg-ink-950 p-2.5`}>
            {Array.from({ length: side * side }, (_, index) => {
              const free = disabled.includes(index);
              return (
                <button
                  key={index}
                  type="button"
                  onClick={() => toggleCell(index)}
                  aria-pressed={free}
                  aria-label={`Casilla ${index + 1}${free ? " (libre)" : ""}`}
                  className={`flex aspect-square items-center justify-center rounded-md text-xs font-bold transition ${
                    free
                      ? "bg-brand text-ink-950"
                      : "bg-ink-800 text-mist/60 hover:bg-brand/20"
                  }`}
                >
                  {free ? "LIBRE" : index + 1}
                </button>
              );
            })}
          </div>
          <div className="text-sm text-mist">
            <p>
              <span className="font-semibold text-white">{disabled.length}</span>{" "}
              {disabled.length === 1 ? "celda libre" : "celdas libres"}
            </p>
            <p>
              <span className="font-semibold text-white">{playableCells(bingo)}</span>{" "}
              casillas con valor por cartón
            </p>
            {disabled.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  updateBingo((prev) => ({ ...prev, positions_disabled: [] }))
                }
                className="mt-2 font-semibold text-brand hover:text-white"
              >
                Quitar todas
              </button>
            )}
          </div>
        </div>
      </SectionCard>
    </div>
  );
};

export default CardSection;
