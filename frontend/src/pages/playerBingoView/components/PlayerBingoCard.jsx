import { useEffect } from "react";
import CardCodeBadge from "./CardCodeBadge";
import { brandImage } from "../../../utils/brandImages";
import {
  resolveGridStyle,
  ensureCardFont,
  fontStyle,
  numberColor,
  textEffectStyle,
  gridContainerStyle,
  cellStyle,
  headerLetters,
  withOpacity,
} from "../../../utils/cardTheme";

const GRID_COLS = {
  3: "grid-cols-3",
  4: "grid-cols-4",
  5: "grid-cols-5",
};

// Contenido de una celda libre: imagen/texto de la apariencia, o el comportamiento
// anterior (marca + imagen propia de la celda) si no se configuró ninguno.
const FreeCell = ({ cell, appearance, gs, cq }) => {
  if (appearance?.free_cell_image) {
    return (
      <img
        src={appearance.free_cell_image}
        alt="Casilla libre"
        className="h-full w-full object-contain p-1"
      />
    );
  }
  if (appearance?.free_cell_text) {
    return (
      <span
        className="select-none px-0.5 text-center uppercase leading-tight"
        style={{ ...fontStyle(gs), color: gs.marked_color, fontSize: cq(0.13) }}
      >
        {appearance.free_cell_text}
      </span>
    );
  }
  return (
    <>
      {appearance?.dial_image && (
        <img
          src={appearance.dial_image}
          alt="Casilla libre"
          className="absolute inset-0 h-full w-full object-cover"
          style={{ borderRadius: "inherit" }}
        />
      )}
      {cell.default_image && (
        <img src={brandImage(cell.default_image)} alt="Casilla libre" className="relative h-3/4 w-3/4 object-contain" />
      )}
    </>
  );
};

// Fila de letras encima de las columnas. Cada columna muestra su imagen
// (appearance.header_images[i]) o, si no tiene, su letra. Con appearance.header_image
// la fila es una sola franja con esa imagen de fondo y las columnas van encima.
const HeaderRow = ({ gs, appearance, dimension, gridColsClass, baseCell, font, cq }) => {
  const images = appearance?.header_images || [];
  const hasImages = images.slice(0, dimension).some(Boolean);
  const strip = appearance?.header_image;
  const showLetters = !strip || appearance?.header_show_letters !== false;
  // Con imágenes por columna la fila es más alta para que se lean.
  const height = hasImages ? cq(0.75) : undefined;

  const content = (letter, i) =>
    images[i] ? (
      <img src={images[i]} alt={letter || `Columna ${i + 1}`} className="h-full w-full object-contain p-[6%]" />
    ) : showLetters ? (
      letter
    ) : null;

  const letterStyle = {
    ...font,
    fontSize: cq(0.4),
    color: gs.header_text_color,
    ...textEffectStyle(gs, gs.header_text_color),
  };

  if (strip) {
    return (
      <div
        className="relative overflow-hidden select-none"
        style={{ gridColumn: "1 / -1", borderRadius: baseCell.borderRadius }}
      >
        <img
          src={strip}
          alt=""
          className="block w-full h-auto object-cover"
          style={{ minHeight: hasImages ? cq(0.75) : showLetters ? cq(0.55) : undefined }}
        />
        <div className={`absolute inset-0 grid ${gridColsClass}`} style={{ gap: gridContainerStyle(gs).gap }}>
          {headerLetters(gs, dimension).map((letter, i) => (
            <div key={`h${i}`} className="flex min-h-0 items-center justify-center" style={letterStyle}>
              {content(letter, i)}
            </div>
          ))}
        </div>
      </div>
    );
  }

  return headerLetters(gs, dimension).map((letter, i) => (
    <div
      key={`h${i}`}
      className="flex items-center justify-center overflow-hidden py-1 select-none"
      style={{
        ...baseCell,
        backgroundColor: gs.header_colors[i % gs.header_colors.length],
        height,
        ...letterStyle,
      }}
    >
      {content(letter, i)}
    </div>
  ));
};

export const PlayerBingoCard = ({
  bingoCard,
  rows,
  cols,
  bingoAppearance,
  onMarkSquare,
  cardboardCode,
  desktop = false,
  fluid = false,
  highlight, // índices de la figura ganadora: se resaltan y el resto se atenúa
  onMoveCode, // editor: permite arrastrar el número del cartón
}) => {
  const gs = resolveGridStyle(bingoAppearance?.grid_style);

  useEffect(() => {
    ensureCardFont(gs.font);
  }, [gs.font]);

  if (!bingoCard) {
    return (
      <div className="flex items-center justify-center p-8">
        <p className="text-gray-400">Cargando carton...</p>
      </div>
    );
  }

  const dimension = Number.isInteger(cols) && cols > 0 ? cols : 5;
  const gridColsClass = GRID_COLS[dimension] || "grid-cols-5";
  const baseCell = cellStyle(gs);
  const font = fontStyle(gs);
  // Los textos se miden en cqw (ancho del cartón): se ve igual a cualquier tamaño.
  const cq = (k) => `${((100 / dimension) * k).toFixed(2)}cqw`;

  return (
    // fluid: ocupa el ancho que le dé el contenedor (la vista del jugador lo ajusta a la pantalla).
    <div
      className={`mx-auto w-full ${fluid ? "" : desktop ? "max-w-lg" : "max-w-md"}`}
      style={{ containerType: "inline-size" }}
    >
      <div
        className="relative rounded-xl overflow-hidden shadow-2xl border border-white/10"
        style={{
          backgroundColor: bingoAppearance?.background_color || "#1e293b",
          ...(bingoAppearance?.background_image
            ? {
                backgroundImage: `url(${bingoAppearance.background_image})`,
                backgroundSize: "cover",
                backgroundPosition: "center",
                backgroundRepeat: "no-repeat",
              }
            : {
                backgroundImage: `
                  linear-gradient(45deg, rgba(255,255,255,0.04) 25%, transparent 25%),
                  linear-gradient(-45deg, rgba(255,255,255,0.04) 25%, transparent 25%),
                  linear-gradient(45deg, transparent 75%, rgba(255,255,255,0.04) 75%),
                  linear-gradient(-45deg, transparent 75%, rgba(255,255,255,0.04) 75%)
                `,
                backgroundSize: "20px 20px",
                backgroundPosition: "0 0, 0 10px, 10px -10px, -10px 0px",
              }),
        }}
      >
        {/* Banner / Header Image */}
        {bingoAppearance?.banner && (
          <img
            src={brandImage(bingoAppearance.banner)}
            alt="Banner"
            className="w-full h-auto"
          />
        )}

        {/* Bingo Grid */}
        <div className="p-3 md:p-4">
          <div className={`grid ${gridColsClass}`} style={gridContainerStyle(gs)}>
            {/* Fila de letras (B-I-N-G-O), alineada con las columnas */}
            {gs.header_enabled && (
              <HeaderRow
                gs={gs}
                appearance={bingoAppearance}
                dimension={dimension}
                gridColsClass={gridColsClass}
                baseCell={baseCell}
                font={font}
                cq={cq}
              />
            )}

            {bingoCard.map((cell, index) => {
              const isFree = cell.value === "Disabled";
              const color = numberColor(gs, index, dimension);
              const lit = highlight?.includes(index);
              return (
                <div
                  key={index}
                  className={`
                    aspect-square flex justify-center items-center relative overflow-hidden
                    ${isFree ? "pointer-events-none" : "cursor-pointer hover:brightness-95 active:scale-95"}
                    transition-all duration-150
                  `}
                  style={{
                    ...baseCell,
                    ...(highlight?.length &&
                      (lit
                        ? { boxShadow: `0 0 0 ${cq(0.05)} #fbbf24, 0 0 ${cq(0.2)} ${cq(0.03)} #fbbf24`, zIndex: 1 }
                        : { opacity: 0.45 })),
                  }}
                  onClick={() => onMarkSquare(cell, index)}
                >
                  {isFree ? (
                    <FreeCell cell={cell} appearance={bingoAppearance} gs={gs} cq={cq} />
                  ) : cell.type === "image" ? (
                    <img
                      src={cell.value}
                      alt="Carton"
                      className="w-full h-full object-cover"
                    />
                  ) : cell.value ? (
                    <span
                      className="select-none leading-none"
                      style={{
                        ...font,
                        color,
                        ...textEffectStyle(gs, color),
                        fontSize: cell.value.length > 3 ? cq(0.15) : cq(0.38),
                      }}
                    >
                      {cell.value}
                    </span>
                  ) : null}

                  {/* Mark Overlay */}
                  {cell.isMarked && !isFree && (
                    <div className="absolute inset-0 flex items-center justify-center animate-mark-in">
                      {bingoAppearance?.dial_image ? (
                        <img
                          src={bingoAppearance.dial_image}
                          alt="Marked"
                          className="w-full h-full object-cover opacity-70"
                        />
                      ) : (
                        // Marcador translúcido: el número se sigue leyendo debajo.
                        <div
                          className="h-[82%] w-[82%] rounded-full"
                          style={{
                            backgroundColor: withOpacity(gs.marked_color, 0.45),
                            boxShadow: `inset 0 0 0 ${cq(0.04)} ${withOpacity(gs.marked_color, 0.85)}`,
                          }}
                        />
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="relative">
          {bingoAppearance?.footer && (
            <img
              src={brandImage(bingoAppearance.footer)}
              alt="Footer"
              className="w-full h-auto"
            />
          )}
          {/* Número del cartón por defecto (sin code_style) */}
          {!bingoAppearance?.code_style && (
          <div className={`
            card-code-label ${bingoAppearance?.footer ? "absolute bottom-1 right-2" : "text-right px-3 pb-2"}
            text-[10px] md:text-xs font-bold
          `}>
            <span className="bg-black/50 text-white/80 px-2 py-0.5 rounded">
              CARTON # {cardboardCode || "-----"}
            </span>
          </div>
          )}
        </div>
        {bingoAppearance?.code_style && (
          <CardCodeBadge appearance={bingoAppearance} gs={gs} code={cardboardCode} onMove={onMoveCode} />
        )}
      </div>
    </div>
  );
};
