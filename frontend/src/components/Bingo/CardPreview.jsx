import { PlayerBingoCard } from "../../pages/playerBingoView/components/PlayerBingoCard";
import { sampleCard, sideOf } from "../../utils/sampleCard";


// Vista previa (no interactiva) de cómo verán el cartón los jugadores.
export const CardPreview = ({ bingo, code = "K7PQ4M", onMoveCode, className = "" }) => {
  const side = sideOf(bingo.dimensions);
  return (
    <div className={onMoveCode ? className : `pointer-events-none ${className}`}>
      <PlayerBingoCard
        bingoCard={sampleCard(bingo)}
        rows={side}
        cols={side}
        bingoAppearance={bingo.bingo_appearance || {}}
        onMarkSquare={() => {}}
        cardboardCode={code}
        onMoveCode={onMoveCode}
        fluid
      />
    </div>
  );
};
