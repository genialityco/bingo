import { useEffect, useRef, useState } from "react";
import { Alert } from "@material-tailwind/react";
import { Navigate, useParams } from "react-router-dom";
import { shuffle } from "../../utils/AuxiliaryFunctions";
import io from "socket.io-client";
import bingoServices from "../../services/bingoService";
import bingoCardboardService from "../../services/bingoCardboardService";
import { useAuth } from "../../context/AuthContext";
import { useLoading } from "../../context/LoadingContext";
import { MessageDialog } from "./components/MessageDialog";
import { PlayerBingoCard } from "./components/PlayerBingoCard";
import { BallotHistoryTable } from "./components/BallotHistoryTable";
import { DesktopVideo, ChatPanel } from "./components/VideoChat";
import { ShowLastBallot } from "./components/ShowLastBallot";
import {
  MegaphoneIcon,
  ArrowPathIcon,
  ArrowsRightLeftIcon,
} from "@heroicons/react/24/solid";
import dayjs from "dayjs";

const SOCKET_SERVER_URL = import.meta.env.VITE_SOCKET_SERVER_URL;

// Reintentos con espera creciente y aleatoria: si el servidor se reinicia,
// miles de jugadores no reconectan todos en el mismo instante.
const SOCKET_OPTIONS = {
  transports: ["websocket"],
  reconnection: true,
  reconnectionAttempts: Infinity,
  reconnectionDelay: 1000,
  reconnectionDelayMax: 15000,
  randomizationFactor: 0.5,
  timeout: 20000,
};

// Las marcas del cartón se guardan agrupadas: varios clics seguidos = una escritura.
const SAVE_MARKS_DELAY_MS = 800;

export const PlayerBingoPage = () => {
  const { user, userName } = useAuth();
  const { showLoading, hideLoading } = useLoading();
  const { bingoCode } = useParams();
  // El id interno se obtiene al buscar la sala por su código.
  const [bingoId, setBingoId] = useState(null);
  const [notFound, setNotFound] = useState(false);
  // Sin cartón en esta sala: el jugador elige uno nuevo o recupera uno con su código.
  const [needsCardboardChoice, setNeedsCardboardChoice] = useState(false);

  // Game state
  const [bingoConfig, setBingoConfig] = useState(null);
  const [bingoCard, setBingoCard] = useState("");
  const [rows, setRows] = useState();
  const [cols, setCols] = useState();
  const [ballotsHistory, setBallotsHistory] = useState([]);
  // lastBallot is tracked for game state but displayed via the video stream
  const [, setLastBallot] = useState("");
  const [userNickname, setUserNickname] = useState("");
  const [cardboardCode, setCardboardCode] = useState("");
  const [cardboardId, setCardboardId] = useState("");

  // UI state
  const [showAlert, setShowAlert] = useState(false);
  const [alertData, setAlertData] = useState({
    color: "lightBlue",
    message: "",
  });
  const [messageLastBallot, setMessageLastBallot] = useState(
    "¡El juego aún no ha iniciado!",
  );
  const [logs, setLogs] = useState([]);
  const [message, setMessage] = useState("");
  const [chat, setChat] = useState([]);

  const socketRef = useRef(null);
  // Los listeners del socket se registran una vez; leen los handlers más
  // recientes desde aquí para no quedarse con estado viejo.
  const handlersRef = useRef({});
  const historyLengthRef = useRef(0);
  const pendingMarksRef = useRef(null);
  const marksTimerRef = useRef(null);

  const getBingo = async () => {
    let response;
    try {
      response = await bingoServices.findBingoByField(
        "bingo_code",
        bingoCode,
        showLoading,
        hideLoading,
      );
    } catch {
      setNotFound(true);
      return;
    }
    if (response?.status !== "Success") {
      setNotFound(true);
      return;
    }
    const bingo = response.data;
    const [rows, cols] = bingo.dimensions.split("x").map(Number);
    setBingoId(bingo._id);
    setBingoConfig(bingo);
    setRows(rows);
    setCols(cols);

    const history = bingo.history_of_ballots || [];
    historyLengthRef.current = history.length;
    setBallotsHistory(history);
    if (history.length > 0) {
      setLastBallot(history[history.length - 1]);
      setMessageLastBallot("¡El juego ha comenzado!");
    }

    setUserNickname(userName);
    initialValidation(bingo);
  };

  // Sin sesión o sin nombre, el jugador pasa primero por /jugar.
  const mustJoinFirst = !user || !userName;

  useEffect(() => {
    if (!mustJoinFirst) getBingo();
  }, [user?.uid, userName, bingoCode]);

  // Una sola conexión por página y por bingo. Al conectar (y en cada
  // reconexión) se une a la sala del bingo y recibe el estado actual en el ack.
  useEffect(() => {
    if (!bingoId) return;
    const socket = io(SOCKET_SERVER_URL, SOCKET_OPTIONS);
    socketRef.current = socket;

    socket.on("connect", () => {
      socket.emit("joinBingo", { bingoId }, (state) => {
        if (state?.ok) handlersRef.current.applyBingoState(state);
        handlersRef.current.announcePlayer();
      });
    });
    socket.on("userConnected", (data) => handlersRef.current.addLog(data.message));
    socket.on("ballotsUpdate", (state) => handlersRef.current.applyBingoState(state));
    socket.on("sangBingo", (data) => handlersRef.current.handleSocketSangBingo(data));
    socket.on("chat message", (msg) => {
      setChat((prevChat) => [...prevChat, msg]);
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [bingoId]);

  // El nombre puede llegar después de conectar (login, cartón existente).
  useEffect(() => {
    handlersRef.current.announcePlayer?.();
  }, [userNickname]);

  // Guarda las marcas pendientes al salir de la página.
  useEffect(() => {
    const flush = () => flushMarks();
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, []);

  const loadCardboard = (cardboard, message) => {
    setNeedsCardboardChoice(false);
    setUserNickname(cardboard.playerName);
    setCardboardCode(cardboard.cardboard_code);
    setCardboardId(cardboard._id);
    setBingoCard(cardboard.game_card_values);
    setShowAlert(true);
    setAlertData({ color: "green", message });
    setTimeout(() => setShowAlert(false), 1500);
  };

  // Si ya tiene cartón en esta sala, lo carga. Si no, le pregunta si quiere
  // uno nuevo o recuperar uno con su código (no se crea ninguno a ciegas).
  const initialValidation = async (bingo) => {
    const result = await bingoCardboardService.findCardboardsByFields(
      { userId: user.uid, bingoId: bingo._id },
      showLoading,
      hideLoading,
    );
    if (result.status === "Success") {
      loadCardboard(result.data[0], "¡Ya puedes empezar a jugar!");
    } else {
      setNeedsCardboardChoice(true);
    }
  };

  const createNewCardboard = () => {
    const [r, c] = [rows, cols];
    generateBingoCard(
      bingoConfig._id,
      bingoConfig.bingo_values,
      bingoConfig.positions_disabled,
      r,
      c,
    );
    setNeedsCardboardChoice(false);
  };

  // Recupera un cartón (por ejemplo, desde otro dispositivo) con su código.
  const getExistingCardboard = async (code) => {
    try {
      const cardboard = await bingoCardboardService.claimCardboard(
        code,
        showLoading,
        hideLoading,
      );
      if (String(cardboard.bingoId) !== String(bingoId)) {
        setAlertData({ color: "red", message: "Ese cartón es de otra sala." });
        setShowAlert(true);
        setTimeout(() => setShowAlert(false), 3000);
        return false;
      }
      loadCardboard(cardboard, "Cartón recuperado correctamente.");
      return true;
    } catch {
      setAlertData({ color: "red", message: "No encontramos un cartón con ese código." });
      setShowAlert(true);
      setTimeout(() => setShowAlert(false), 3000);
      return false;
    }
  };

  const sendChat = (e) => {
    e.preventDefault();
    const date = dayjs().format("YYYY-MM-DD HH:mm:ss");
    const dataMessage = {
      userId: user.uid,
      userName: userName,
      message: message,
      date,
    };
    socketRef.current?.emit("chat message", dataMessage);
    setChat((prevChat) => [...prevChat, dataMessage]);
    setMessage("");
  };

  const handleSocketSangBingo = (data) => {
    handleSangBingo(data);
    addBingoSingingLog(data);
  };

  const addLog = (message) => {
    setLogs((prevLogs) => [...prevLogs, message]);
  };

  // Aplica el estado que llega por socket ({ history_of_ballots, figureChanged })
  // sin volver a descargar el bingo. Solo se pide por HTTP si cambió la figura,
  // porque su imagen e índices no viajan en el evento.
  const applyBingoState = (state) => {
    if (state.bingoId && state.bingoId !== bingoId) return;
    const history = state.history_of_ballots || [];
    const previousLength = historyLengthRef.current;
    historyLengthRef.current = history.length;
    setBallotsHistory(history);

    if (history.length > 0) {
      setLastBallot(history[history.length - 1]);
      if (history.length !== previousLength) {
        setMessageLastBallot("¡El juego ha comenzado!");
      }
    } else if (previousLength > 0) {
      setLastBallot("");
      resetGame();
    }

    if (state.figureChanged) {
      getBallotsHistory();
    }
  };

  const announcePlayer = () => {
    if (userNickname && socketRef.current?.connected) {
      socketRef.current.emit("announcePlayer", { playerName: userNickname });
    }
  };

  const addBingoSingingLog = (data) => {
    const { userId, status } = data;
    if (userId === userNickname) {
      status === "Validando"
        ? addLog(`¡Has cantado bingo!`)
        : status
          ? addLog(`¡Has ganado el bingo!`)
          : addLog(`¡Aún no ganas el bingo!`);
    } else {
      status === "Validando"
        ? addLog(`¡El jugador ${userId} ha cantado bingo!`)
        : status
          ? addLog(`¡El jugador ${userId} ha ganado el bingo!`)
          : addLog(`¡El jugador ${userId} aún no gana el bingo!`);
    }
  };

  const handleSangBingo = (data) => {
    const { userId, status } = data;
    let message, color;
    if (userId === userNickname) {
      setMessageLastBallot("¡Alguien ha cantado, estamos validando!");
      message =
        status === "Validando"
          ? "Estamos validando el juego, ¡espera un momento!"
          : status
            ? "Felicidades! Eres el ganador!."
            : "Lo sentimos, no has ganado, revisa las balotas.";
      color = status === "Validando" ? "gray" : status ? "green" : "red";
      setMessageLastBallot(message);
    } else {
      message =
        status === "Validando"
          ? "Alguien ha cantado, ¡espera un momento!"
          : status
            ? "Alguien ha cantado y es un ganador."
            : "Lo sentimos, no es un ganador esta vez.";
      color = status === "Validando" ? "gray" : status ? "green" : "red";
      setMessageLastBallot(message);
    }
    setAlertData({ color, message });
    setShowAlert(true);
    setTimeout(() => setShowAlert(false), 6000);
  };

  const handleBingoCall = async () => {
    try {
      await bingoServices.sangBingo(
        bingoCard,
        bingoConfig._id,
        userNickname,
        cardboardCode,
      );
    } catch (error) {
      console.error(error);
    }
  };

  // Guarda el cartón recién generado. Si el jugador ya tenía uno en esta sala
  // ("Cambiar"), lo reemplaza en lugar de crear otro. El código lo genera el servidor.
  const saveCardboard = async (id, card) => {
    try {
      if (cardboardId) {
        pendingMarksRef.current = null;
        clearTimeout(marksTimerRef.current);
        await bingoCardboardService.updateCardboard(cardboardId, {
          game_card_values: card,
        });
        return;
      }
      const cardboardSaved = await bingoCardboardService.createCardboard(
        {
          playerName: userName,
          bingoId: bingoConfig ? bingoConfig._id : id,
          game_card_values: card,
        },
        showLoading,
        hideLoading,
      );
      setCardboardId(cardboardSaved.data._id);
      setCardboardCode(cardboardSaved.data.cardboard_code);
    } catch (error) {
      console.error("Error saving cardboard:", error);
    }
  };

  const resetGame = async (localReset = false) => {
    if (cardboardId) {
      const resetMarkedSquares = bingoCard.map((square) =>
        square.value === "Disabled" ? square : { ...square, isMarked: false },
      );
      setBingoCard(resetMarkedSquares);
      updateMarkSquare(resetMarkedSquares, cardboardId);
      if (!localReset) {
        setMessageLastBallot(
          "¡El bingo ha sido reiniciado, comienza una nueva ronda!",
        );
      }
      getBallotsHistory();
    } else {
      console.error("No existe cardboardId");
    }
  };

  const generateBingoCard = (id, values, positionsDisabled, rows, cols) => {
    let card = Array.from({ length: rows * cols }, () => ({
      value: null,
      _id: null,
      isMarked: false,
      default_image: null,
      type: null,
    }));

    positionsDisabled.forEach((disabled) => {
      card[disabled.position] = {
        ...card[disabled.position],
        value: "Disabled",
        default_image: disabled.default_image,
        marked: true,
      };
    });

    let shuffledValues = shuffle(values);
    let valuesWithPositions = shuffledValues.filter(
      (value) => value.positions.length > 0,
    );
    let valuesWithoutPositions = shuffledValues.filter(
      (value) => value.positions.length === 0,
    );
    let assignedValues = new Set();

    valuesWithPositions.forEach((value) => {
      value.positions.forEach((pos) => {
        if (
          pos >= 0 &&
          pos < rows * cols &&
          card[pos].value === null &&
          !assignedValues.has(value.carton_value)
        ) {
          card[pos] = {
            ...card[pos],
            value: value.carton_value,
            type: value.carton_type,
            _id: value._id,
          };
          assignedValues.add(value.carton_value);
        }
      });
    });

    valuesWithoutPositions.forEach((value) => {
      let availablePositions = card.flatMap((cell, index) =>
        cell.value === null ? index : [],
      );
      if (availablePositions.length > 0) {
        let chosenPosition =
          availablePositions[
            Math.floor(Math.random() * availablePositions.length)
          ];
        if (!assignedValues.has(value.carton_value)) {
          card[chosenPosition] = {
            ...card[chosenPosition],
            value: value.carton_value,
            type: value.carton_type,
            _id: value._id,
          };
          assignedValues.add(value.carton_value);
        }
      }
    });

    setBingoCard(card);
    saveCardboard(id, card);
  };

  const handleMarkSquare = (item, index) => {
    if (item.value !== "Disabled") {
      setBingoCard((currentMarks) => {
        const currentMark = currentMarks[index];
        const newMarkStatus = !currentMark.isMarked;

        if (
          newMarkStatus === currentMark.isMarked &&
          item._id === currentMark.value
        ) {
          return currentMarks;
        }

        const updatedMarks = [...currentMarks];
        updatedMarks[index] = {
          ...updatedMarks[index],
          isMarked: newMarkStatus,
        };

        updateMarkSquare(updatedMarks, cardboardId);
        return updatedMarks;
      });
    }
  };

  const updateMarkSquare = (updatedMarks, cardboardId) => {
    pendingMarksRef.current = { updatedMarks, cardboardId };
    clearTimeout(marksTimerRef.current);
    marksTimerRef.current = setTimeout(flushMarks, SAVE_MARKS_DELAY_MS);
  };

  // Solo usa refs: es seguro llamarla desde listeners registrados una vez.
  function flushMarks() {
    clearTimeout(marksTimerRef.current);
    const pending = pendingMarksRef.current;
    pendingMarksRef.current = null;
    if (!pending?.cardboardId) return;
    bingoCardboardService
      .updateCardboard(pending.cardboardId, {
        game_card_values: pending.updatedMarks,
      })
      .catch((error) => console.error("Error guardando el cartón:", error));
  }

  const getBallotsHistory = async () => {
    const response = await bingoServices.getBingoById(bingoId);
    setBingoConfig(response);
    setBallotsHistory(response.history_of_ballots);
    historyLengthRef.current = response.history_of_ballots.length;

    if (response.history_of_ballots.length > 0) {
      const lastBallotId =
        response.history_of_ballots[response.history_of_ballots.length - 1];
      setLastBallot(lastBallotId);
      setMessageLastBallot("¡El juego ha comenzado!");
    }
  };

  const changeCardboard = () => {
    generateBingoCard(
      bingoConfig._id,
      bingoConfig.bingo_values,
      bingoConfig.positions_disabled,
      rows,
      cols,
    );
  };

  handlersRef.current = {
    applyBingoState,
    announcePlayer,
    addLog,
    handleSocketSangBingo,
  };

  const [showChat, setShowChat] = useState(false);

  const ActionButtons = ({ mobile = false }) => (
    <div className={`flex justify-center ${mobile ? "gap-2" : "gap-3"} py-3 shrink-0`}>
      <button
        onClick={handleBingoCall}
        className={`
          flex items-center gap-1.5 font-semibold rounded-lg
          bg-gradient-to-r from-green-500 to-green-700
          hover:from-green-400 hover:to-green-600
          text-white shadow-lg shadow-green-600/25 hover:shadow-green-600/40
          active:scale-95 transition-all duration-150
          ${mobile ? "px-3 py-2 text-xs" : "px-4 py-2.5 text-sm"}
        `}
      >
        <MegaphoneIcon className={mobile ? "h-3.5 w-3.5" : "h-4 w-4"} />
        {mobile ? "Cantar" : "Cantar Loteria"}
      </button>
      <button
        onClick={() => resetGame(true)}
        className={`
          flex items-center gap-1.5 font-semibold rounded-lg
          bg-gradient-to-r from-blue-500 to-indigo-600
          hover:from-blue-400 hover:to-indigo-500
          text-white shadow-lg shadow-blue-500/25 hover:shadow-blue-500/40
          active:scale-95 transition-all duration-150
          ${mobile ? "px-3 py-2 text-xs" : "px-4 py-2.5 text-sm"}
        `}
      >
        <ArrowPathIcon className={mobile ? "h-3.5 w-3.5" : "h-4 w-4"} />
        Limpiar
      </button>
      <button
        onClick={changeCardboard}
        className={`
          flex items-center gap-1.5 font-semibold rounded-lg
          bg-gradient-to-r from-gray-500 to-gray-600
          hover:from-gray-400 hover:to-gray-500
          text-white shadow-lg shadow-gray-500/20 hover:shadow-gray-500/35
          active:scale-95 transition-all duration-150
          ${mobile ? "px-3 py-2 text-xs" : "px-4 py-2.5 text-sm"}
        `}
      >
        <ArrowsRightLeftIcon className={mobile ? "h-3.5 w-3.5" : "h-4 w-4"} />
        Cambiar
      </button>
    </div>
  );

  if (mustJoinFirst) {
    return <Navigate to={`/jugar?codigo=${encodeURIComponent(bingoCode)}`} replace />;
  }

  if (notFound) {
    return (
      <div className="h-[calc(100vh-4rem)] flex flex-col items-center justify-center gap-4 bg-gray-950 text-center px-4">
        <p className="text-xl font-semibold text-white">
          No encontramos la sala «{bingoCode}».
        </p>
        <a href="/jugar" className="rounded-xl bg-green-600 px-5 py-2.5 font-semibold text-white hover:bg-green-500">
          Probar con otro código
        </a>
      </div>
    );
  }

  return (
    <div
      className="h-[calc(100vh-4rem)] flex flex-col overflow-hidden bg-gray-950 bg-cover bg-center bg-no-repeat"
      style={{ backgroundImage: "url('/fondo.jpeg')" }}
    >
      <MessageDialog
        open={needsCardboardChoice}
        onNewCardboard={createNewCardboard}
        getExistingCardboard={getExistingCardboard}
      />
      <ShowLastBallot messageLastBallot={messageLastBallot} />

      {/* Global Alert */}
      {showAlert && (
        <Alert
          color={alertData.color}
          onClose={() => setShowAlert(false)}
          className="fixed w-11/12 bottom-16 left-1/2 transform -translate-x-1/2 z-50 shadow-2xl"
        >
          {alertData.message}
        </Alert>
      )}

      {/* Status bar */}
      {messageLastBallot && (
        <div className="bg-gradient-to-r from-gray-900 via-gray-800 to-gray-900 text-gray-200 text-center text-xs py-1.5 px-4 shrink-0 border-b border-indigo-500/30">
          <span className="tracking-wide">{messageLastBallot}</span>
        </div>
      )}

      {/* ====== DESKTOP LAYOUT (lg+) ====== */}
      <div className="hidden lg:flex flex-1 min-h-0 overflow-hidden gap-3 p-3">
        {/* Left column: Card + Buttons */}
        <div className="w-[55%] flex flex-col min-h-0">
          <div className="flex-1 overflow-y-auto">
            {bingoConfig && (
              <PlayerBingoCard
                bingoCard={bingoCard}
                rows={rows}
                cols={cols}
                bingoAppearance={bingoConfig.bingo_appearance}
                onMarkSquare={handleMarkSquare}
                cardboardCode={cardboardCode}
                desktop
              />
            )}
          </div>
          <ActionButtons />
        </div>

        {/* Right column: Video + History + Chat */}
        <div className="w-[45%] flex flex-col gap-3 min-h-0">
          {/* Video */}
          <div className="shrink-0">
            <DesktopVideo />
          </div>

          {/* Ballot History */}
          <div className="shrink-0 max-h-[35%] overflow-y-auto">
            {bingoConfig && (
              <BallotHistoryTable
                bingoConfig={bingoConfig}
                ballotsHistory={ballotsHistory}
              />
            )}
          </div>

          {/* Chat fills remaining space */}
          <div className="flex-1 min-h-0">
            <ChatPanel
              visible={true}
              onToggle={() => {}}
              userUid={user?.uid}
              chat={chat}
              logs={logs}
              message={message}
              setMessage={setMessage}
              sendChat={sendChat}
            />
          </div>
        </div>
      </div>

      {/* ====== MOBILE LAYOUT (<lg) ====== */}
      <div className="flex lg:hidden flex-col flex-1 overflow-y-auto">
        {/* Video — compact at the top */}
        <div className="shrink-0 px-2 pt-2">
          <div
            className="relative w-full rounded-xl overflow-hidden border border-white/10"
            style={{ aspectRatio: "16/9" }}
          >
            <img
              src="/ESCENARIO.png"
              alt="Video Placeholder"
              className="w-full h-full object-cover"
            />
          </div>
        </div>

        {/* Bingo Card */}
        <div className="px-2 pt-3">
          {bingoConfig && (
            <PlayerBingoCard
              bingoCard={bingoCard}
              rows={rows}
              cols={cols}
              bingoAppearance={bingoConfig.bingo_appearance}
              onMarkSquare={handleMarkSquare}
              cardboardCode={cardboardCode}
            />
          )}
        </div>

        {/* Action buttons */}
        <div className="px-2">
          <ActionButtons mobile />
        </div>

        {/* Ballot History — collapsible */}
        <div className="px-2 pb-20">
          {bingoConfig && (
            <BallotHistoryTable
              bingoConfig={bingoConfig}
              ballotsHistory={ballotsHistory}
              defaultOpen={false}
            />
          )}
        </div>
      </div>

      {/* Mobile chat — floating button + slide-up panel */}
      <div className="lg:hidden">
        {showChat ? (
          <div className="fixed inset-x-0 bottom-0 z-20 h-[45vh] shadow-2xl">
            <ChatPanel
              visible={true}
              onToggle={() => setShowChat(false)}
              userUid={user?.uid}
              chat={chat}
              logs={logs}
              message={message}
              setMessage={setMessage}
              sendChat={sendChat}
            />
          </div>
        ) : (
          <ChatPanel
            visible={false}
            onToggle={() => setShowChat(true)}
            userUid={user?.uid}
            chat={chat}
            logs={logs}
            message={message}
            setMessage={setMessage}
            sendChat={sendChat}
          />
        )}
      </div>
    </div>
  );
};
