import React, { useState } from "react";
import {
  Dialog,
  DialogBody,
  DialogHeader,
  IconButton,
  Button,
  Input,
} from "@material-tailwind/react";
import { XMarkIcon } from "@heroicons/react/24/outline";
import { syncCard } from "../../../utils/cardValues";
import BingoCardStatic from "../../../components/BingoCard";
import bingoServices from "../../../services/bingoService";
import bingoCardboardService from "../../../services/bingoCardboardService";

export const BingoCardInputDialog = ({ isOpen, onClose, bingoId }) => {
  const [cardboardCode, setCardboardCode] = useState("");
  const [cardboardDetails, setCardboardDetails] = useState(null);
  const [bingoAppearance, setBingoAppearance] = useState({});

  const [notFound, setNotFound] = useState(false);

  const fetchCardboardDetails = async () => {
    setNotFound(false);
    setCardboardDetails(null);
    try {
      const details = await bingoCardboardService.findCardboardsByFields(
        { bingoId, cardboard_code: cardboardCode.trim().toUpperCase() },
        () => {},
        () => {}
      );
      const cardboard = details.data[0];
      const bingoData = await bingoServices.getBingoById(bingoId);
      setBingoAppearance(bingoData.bingo_appearance);
      setCardboardDetails({
        ...cardboard,
        game_card_values: syncCard(cardboard.game_card_values, bingoData.bingo_values),
      });
    } catch (error) {
      console.error("Error al obtener detalles del cartón:", error);
      setNotFound(true);
    }
  };

  return (
    <Dialog open={isOpen} onClose={onClose} size="sm">
      <DialogHeader className="flex justify-between items-center">
        <h4 className="text-lg">Ver un cartón</h4>

        <IconButton variant="text" onClick={onClose}>
          <XMarkIcon className="h-6 w-6" />
        </IconButton>
      </DialogHeader>
      <DialogBody>
        <div className="relative flex w-full w-full pb-2">
          <Input
            type="text"
            value={cardboardCode}
            onChange={(e) => setCardboardCode(e.target.value)}
            label="Código del Cartón"
            className="pr-20"
            containerProps={{
              className: "min-w-0",
            }}
          />
          <Button
            size="sm"
            className="!absolute right-1 top-1 rounded"
            onClick={fetchCardboardDetails}
          >
            Buscar
          </Button>
        </div>
        {notFound && <p className="text-sm text-red-300">No hay un cartón con ese código en esta sala.</p>}
        {cardboardDetails && (
          <BingoCardStatic
            bingoCard={cardboardDetails.game_card_values}
            rows={Math.sqrt(cardboardDetails.game_card_values.length)}
            bingoAppearance={bingoAppearance}
            cardboardCode={cardboardDetails.cardboard_code}
            onMarkSquare={() => {}}
          />
        )}
      </DialogBody>
    </Dialog>
  );
};
