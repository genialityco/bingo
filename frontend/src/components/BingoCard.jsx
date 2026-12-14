import { PlayerBingoCard } from "../pages/playerBingoView/components/PlayerBingoCard";

// Cartón de solo lectura para el anfitrión: se ve igual que el del jugador
// (misma apariencia y estilo de cuadrícula), sin poder marcar casillas.
const BingoCardStatic = ({ bingoCard, rows, bingoAppearance, cardboardCode, highlight }) => {
  if (!bingoCard) {
    return <p>Cargando configuración del bingo...</p>;
  }
  const side = Number.isInteger(rows) && rows > 0 ? rows : 5;

  return (
    <div className="pointer-events-none">
      <PlayerBingoCard
        bingoCard={bingoCard}
        rows={side}
        cols={side}
        bingoAppearance={bingoAppearance || {}}
        onMarkSquare={() => {}}
        cardboardCode={cardboardCode}
        highlight={highlight}
      />
    </div>
  );
};

export default BingoCardStatic;
