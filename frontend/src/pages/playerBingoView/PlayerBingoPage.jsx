import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { motion } from "framer-motion";
import io from "socket.io-client";
import {
  ArrowPathIcon,
  ArrowsPointingInIcon,
  ArrowsPointingOutIcon,
  ArrowsRightLeftIcon,
  Squares2X2Icon,
} from "@heroicons/react/24/solid";
import { shuffle } from "../../utils/AuxiliaryFunctions";
import bingoServices from "../../services/bingoService";
import bingoCardboardService from "../../services/bingoCardboardService";
import { useAuth } from "../../context/AuthContext";
import { useLoading } from "../../context/LoadingContext";
import { stageBackgroundStyle } from "../../utils/stageBackground";
import { syncCard } from "../../utils/cardValues";
import { CLAIM } from "../../components/Bingo/ballUtils";
import { ClaimSpotlight } from "../../components/Bingo/Claims";
import { MessageDialog } from "./components/MessageDialog";
import { PlayerBingoCard } from "./components/PlayerBingoCard";
import { ActivityFeed, DrawnBallots, NowPlaying, Panel, Sheet, Toast } from "./components/GamePanels";
import { useFitWidth, useFullscreen, useIsMobile } from "./components/useCardLayout";
import { useGameSounds } from "./components/useGameSounds";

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
// Balotas anteriores que se muestran junto a la actual.
const PREVIOUS_SHOWN = 5;
// La validación tarda ~10s en el servidor; pasado esto se vuelve a habilitar el botón.
const CLAIM_TIMEOUT_MS = 25000;
// El anuncio de otro ganador se cierra solo para no frenar la partida.
const OTHER_WINNER_MS = 9000;
// Al cambiar la configuración, los jugadores vuelven a pedir el bingo repartidos en este lapso.
const REFRESH_SPREAD_MS = 1500;

const noLoading = () => {};

const claimStatus = (status) =>
  status === "Validando" ? CLAIM.VALIDATING : status ? CLAIM.WINNER : CLAIM.NOT_YET;

export const PlayerBingoPage = () => {
  const { user, userName } = useAuth();
  const { showLoading, hideLoading } = useLoading();
  const { bingoCode } = useParams();
  const playSound = useGameSounds();
  // El id interno se obtiene al buscar la sala por su código.
  const [bingoId, setBingoId] = useState(null);
  const [notFound, setNotFound] = useState(false);
  // Sin cartón en esta sala: el jugador elige uno nuevo o recupera uno con su código.
  const [needsCardboardChoice, setNeedsCardboardChoice] = useState(false);

  // Estado del juego
  const [bingoConfig, setBingoConfig] = useState(null);
  const [savedCard, setBingoCard] = useState("");
  const [ballotsHistory, setBallotsHistory] = useState([]);
  const [userNickname, setUserNickname] = useState("");
  const [cardboardCode, setCardboardCode] = useState("");
  const [cardboardId, setCardboardId] = useState("");
  // El cartón guarda una copia de los valores: se muestran (y se cantan) los vigentes.
  const bingoCard = useMemo(() => syncCard(savedCard, bingoConfig?.bingo_values), [savedCard, bingoConfig]);
  // Tamaño configurado. El del cartón puede ser otro hasta que el anfitrión reinicie.
  const [rows, cols] = (bingoConfig?.dimensions || "5x5").split("x").map(Number);
  const cardSide = bingoCard?.length ? Math.sqrt(bingoCard.length) : rows;

  // Interfaz
  const [toast, setToast] = useState(null);
  const [spotlight, setSpotlight] = useState(null);
  const [myClaimPending, setMyClaimPending] = useState(false);
  const [logs, setLogs] = useState([]);
  const [players, setPlayers] = useState(null); // jugadores conectados

  const socketRef = useRef(null);
  // Los listeners del socket se registran una vez; leen los handlers más
  // recientes desde aquí para no quedarse con estado viejo.
  const handlersRef = useRef({});
  const historyLengthRef = useRef(0);
  const pendingMarksRef = useRef(null);
  const marksTimerRef = useRef(null);
  const toastTimerRef = useRef(null);
  const claimTimerRef = useRef(null);
  const refreshTimerRef = useRef(null);
  const triedBallotsRef = useRef(new Set());
  const cardTimerRef = useRef(null);
  const cardVersionRef = useRef(0); // versión de mi cartón (card_version)
  const cardsUpdatedRef = useRef(null); // cards_updated_at del bingo que ya tengo aplicado

  const showToast = (message, tone = "info", ms = 3500) => {
    clearTimeout(toastTimerRef.current);
    setToast({ id: Date.now(), message, tone });
    toastTimerRef.current = setTimeout(() => setToast(null), ms);
  };
  useEffect(
    () => () => {
      clearTimeout(toastTimerRef.current);
      clearTimeout(claimTimerRef.current);
      clearTimeout(refreshTimerRef.current);
      clearTimeout(cardTimerRef.current);
    },
    [],
  );

  const getBingo = async () => {
    let response;
    try {
      response = await bingoServices.findBingoByField("bingo_code", bingoCode, showLoading, hideLoading);
    } catch {
      setNotFound(true);
      return;
    }
    if (response?.status !== "Success") {
      setNotFound(true);
      return;
    }
    const bingo = response.data;
    cardsUpdatedRef.current = bingo.cards_updated_at || null;
    setBingoId(bingo._id);
    setBingoConfig(bingo);

    const history = bingo.history_of_ballots || [];
    historyLengthRef.current = history.length;
    setBallotsHistory(history);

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
        if (state?.ok) {
          handlersRef.current.applyBingoState(state);
          setPlayers(state.players ?? null);
        }
        handlersRef.current.announcePlayer();
      });
    });
    socket.on("userConnected", (data) => handlersRef.current.addLog(data.message));
    socket.on("playersCount", (data) => setPlayers(data.count));
    socket.on("ballotsUpdate", (state) => handlersRef.current.applyBingoState(state));
    socket.on("sangBingo", (data) => handlersRef.current.handleSangBingo(data));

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
    cardVersionRef.current = cardboard.card_version || 0;
    setBingoCard(cardboard.game_card_values);
    showToast(message, "success", 2000);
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
    generateBingoCard(bingoConfig._id, bingoConfig.bingo_values, bingoConfig.positions_disabled, rows, cols);
    setNeedsCardboardChoice(false);
  };

  // Recupera un cartón (por ejemplo, desde otro dispositivo) con su código.
  const getExistingCardboard = async (code) => {
    try {
      const cardboard = await bingoCardboardService.claimCardboard(code, showLoading, hideLoading);
      if (String(cardboard.bingoId) !== String(bingoId)) {
        showToast("Ese cartón es de otra sala.", "error");
        return false;
      }
      loadCardboard(cardboard, "Cartón recuperado correctamente.");
      return true;
    } catch {
      showToast("No encontramos un cartón con ese código.", "error");
      return false;
    }
  };

  const addLog = (message) => {
    setLogs((prevLogs) => [...prevLogs, message]);
  };

  // Aplica el estado que llega por socket ({ history_of_ballots, figureChanged,
  // configChanged, updated_at }) sin volver a descargar el bingo. Solo se pide por HTTP
  // si cambió la figura o la configuración (valores, apariencia), que no viajan en el evento.
  const applyBingoState = (state) => {
    if (state.bingoId && state.bingoId !== bingoId) return;
    const history = state.history_of_ballots || [];
    const previousLength = historyLengthRef.current;
    historyLengthRef.current = history.length;
    setBallotsHistory(history);

    if (history.length > 0 && previousLength === 0) {
      playSound("start");
      showToast("¡Comenzó el juego!", "success");
    } else if (history.length === 0 && previousLength > 0) {
      playSound("restart");
      showToast("El anfitrión reinició el bingo. ¡Nueva ronda!", "warning", 5000);
      resetGame();
    }

    // Al reconectarse, updated_at dice si hubo cambios mientras no estaba. También se pide
    // si salió una balota desconocida (p. ej. un valor aportado por el formulario público).
    const known = new Set((bingoConfig?.bingo_values || []).map((v) => String(v._id)));
    const unknown = history.filter((id) => !known.has(String(id)) && !triedBallotsRef.current.has(String(id)));
    unknown.forEach((id) => triedBallotsRef.current.add(String(id)));
    const outdated = state.updated_at && state.updated_at !== bingoConfig?.updated_at;
    if (!state.figureChanged && (outdated || unknown.length)) {
      clearTimeout(refreshTimerRef.current);
      refreshTimerRef.current = setTimeout(
        () => handlersRef.current.refreshBingo(),
        Math.random() * REFRESH_SPREAD_MS,
      );
    }

    // El anfitrión cambió el juego y el servidor repartió cartones nuevos.
    if ((state.cards_updated_at || null) !== cardsUpdatedRef.current) {
      clearTimeout(cardTimerRef.current);
      cardTimerRef.current = setTimeout(
        () => handlersRef.current.reloadCard(state.cards_updated_at || null),
        Math.random() * REFRESH_SPREAD_MS,
      );
    }

    if (state.figureChanged) {
      refreshBingo();
      showToast("Cambió la figura para ganar.", "info", 5000);
    }
  };

  // Pide el bingo y mi cartón, que el servidor pudo reemplazar.
  const reloadCard = async (cardsUpdatedAt = cardsUpdatedRef.current) => {
    try {
      const [bingo, card] = await Promise.all([
        bingoServices.getBingoById(bingoId),
        cardboardId && bingoCardboardService.getCardboardById(cardboardId, noLoading, noLoading),
      ]);
      setBingoConfig(bingo);
      cardsUpdatedRef.current = cardsUpdatedAt;
      if (!card || (card.card_version || 0) === cardVersionRef.current) return;
      // Las marcas sin guardar eran del cartón anterior.
      clearTimeout(marksTimerRef.current);
      pendingMarksRef.current = null;
      cardVersionRef.current = card.card_version || 0;
      setBingoCard(card.game_card_values);
      showToast("El anfitrión cambió el juego: tienes un cartón nuevo.", "warning", 5000);
      addLog("Recibiste un cartón nuevo.");
    } catch (error) {
      // cardsUpdatedRef no cambió: se reintenta con el siguiente estado que llegue.
      console.error("Error actualizando el cartón:", error);
    }
  };

  const announcePlayer = () => {
    if (userNickname && socketRef.current?.connected) {
      socketRef.current.emit("announcePlayer", { playerName: userNickname, playerId: user?.uid });
    }
  };

  const handleSangBingo = (data) => {
    const { userId, status } = data;
    // Por cartón y no por nombre: dos jugadores pueden llamarse igual.
    const isMe = data.cardboardCode ? data.cardboardCode === cardboardCode : userId === userNickname;
    const claim = { user: userId, status: claimStatus(status), cardboardCode: data.cardboardCode, isMe };

    if (claim.status === CLAIM.VALIDATING) playSound("validating");
    else if (claim.status === CLAIM.WINNER) playSound("winner");
    else if (isMe) playSound("noWin");

    if (isMe) {
      if (claim.status === CLAIM.WINNER) navigator.vibrate?.([120, 60, 120, 60, 300]);
      setMyClaimPending(claim.status === CLAIM.VALIDATING);
      setSpotlight(claim);
      addLog(
        claim.status === CLAIM.VALIDATING
          ? "Cantaste bingo."
          : claim.status === CLAIM.WINNER
            ? "¡Ganaste el bingo!"
            : "Tu cartón aún no completa la figura.",
      );
      return;
    }

    if (claim.status === CLAIM.VALIDATING) {
      showToast(`${userId} cantó bingo. Revisando su cartón…`, "warning", 6000);
      addLog(`${userId} cantó bingo.`);
    } else if (claim.status === CLAIM.WINNER) {
      // Mi propia celebración no la tapa el anuncio de otro ganador.
      setSpotlight((prev) => (prev?.isMe ? prev : claim));
      addLog(`¡${userId} ganó el bingo!`);
    } else {
      showToast(`A ${userId} le faltó. ¡Seguimos jugando!`, "info", 4000);
      addLog(`A ${userId} aún le falta.`);
    }
  };

  const handleBingoCall = async () => {
    if (myClaimPending || !bingoCard) return;
    setMyClaimPending(true);
    // Si el resultado no llega por socket (p. ej. reconexión), se libera el botón.
    clearTimeout(claimTimerRef.current);
    claimTimerRef.current = setTimeout(() => setMyClaimPending(false), CLAIM_TIMEOUT_MS);
    try {
      await bingoServices.sangBingo(bingoCard, bingoConfig._id, userNickname, cardboardCode);
    } catch (error) {
      setMyClaimPending(false);
      const status = error?.response?.status;
      showToast(
        status === 429 ? "Tu cartón ya se está revisando." : "No pudimos enviar tu bingo. Intenta de nuevo.",
        "error",
      );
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
          card_version: cardVersionRef.current,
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
      cardVersionRef.current = cardboardSaved.data.card_version || 0;
      // El servidor lo cambia si el bingo se modificó mientras tanto.
      setBingoCard(cardboardSaved.data.game_card_values);
    } catch (error) {
      if (error?.response?.status === 409) return handlersRef.current.reloadCard();
      console.error("Error saving cardboard:", error);
    }
  };

  // Quita las marcas del cartón (las casillas libres se quedan).
  const resetGame = () => {
    if (!cardboardId || !bingoCard) return;
    const resetMarkedSquares = bingoCard.map((square) =>
      square.value === "Disabled" ? square : { ...square, isMarked: false },
    );
    setBingoCard(resetMarkedSquares);
    updateMarkSquare(resetMarkedSquares, cardboardId);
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
    let valuesWithPositions = shuffledValues.filter((value) => value.positions.length > 0);
    let valuesWithoutPositions = shuffledValues.filter((value) => value.positions.length === 0);
    let assignedValues = new Set();

    valuesWithPositions.forEach((value) => {
      value.positions.forEach((pos) => {
        if (pos >= 0 && pos < rows * cols && card[pos].value === null && !assignedValues.has(value.carton_value)) {
          card[pos] = { ...card[pos], value: value.carton_value, type: value.carton_type, _id: value._id };
          assignedValues.add(value.carton_value);
        }
      });
    });

    valuesWithoutPositions.forEach((value) => {
      let availablePositions = card.flatMap((cell, index) => (cell.value === null ? index : []));
      if (availablePositions.length > 0) {
        let chosenPosition = availablePositions[Math.floor(Math.random() * availablePositions.length)];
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
    if (item.value === "Disabled") return;
    setBingoCard((currentMarks) => {
      const updatedMarks = [...currentMarks];
      updatedMarks[index] = { ...updatedMarks[index], isMarked: !currentMarks[index].isMarked };
      updateMarkSquare(updatedMarks, cardboardId);
      return updatedMarks;
    });
  };

  const updateMarkSquare = (updatedMarks, cardboardId) => {
    pendingMarksRef.current = { updatedMarks, cardboardId, version: cardVersionRef.current };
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
        card_version: pending.version,
      })
      .catch((error) => {
        if (error?.response?.status === 409) handlersRef.current.reloadCard();
        else console.error("Error guardando el cartón:", error);
      });
  }

  // Vuelve a pedir el bingo (p. ej. cuando cambia la figura).
  const refreshBingo = async () => {
    let response;
    try {
      response = await bingoServices.getBingoById(bingoId);
    } catch (error) {
      console.error("Error actualizando el bingo:", error);
      return;
    }
    if (Array.isArray(bingoCard)) {
      const next = syncCard(bingoCard, response.bingo_values);
      if (next.some((cell, i) => cell.value !== bingoCard[i].value)) {
        showToast("El anfitrión cambió valores de tu cartón.", "info", 5000);
      }
    }
    setBingoConfig(response);
    setBallotsHistory(response.history_of_ballots);
    historyLengthRef.current = response.history_of_ballots.length;
  };

  const clearMarks = () => {
    if (window.confirm("¿Quitar todas las marcas de tu cartón?")) resetGame();
  };

  const changeCardboard = () => {
    if (!window.confirm("¿Cambiar tu cartón por uno nuevo? El actual se reemplaza.")) return;
    generateBingoCard(bingoConfig._id, bingoConfig.bingo_values, bingoConfig.positions_disabled, rows, cols);
    showToast("Tienes un cartón nuevo.", "success", 2000);
  };

  handlersRef.current = { applyBingoState, announcePlayer, addLog, handleSangBingo, refreshBingo, reloadCard };

  // Balotas que han salido, en orden, con su valor completo.
  const drawnBallots = useMemo(() => {
    const byId = new Map((bingoConfig?.bingo_values || []).map((v) => [String(v._id), v]));
    return ballotsHistory.map((id) => byId.get(String(id))).filter(Boolean);
  }, [ballotsHistory, bingoConfig]);
  const current = drawnBallots[drawnBallots.length - 1] || null;
  const previous = drawnBallots.slice(-1 - PREVIOUS_SHOWN, -1).reverse();
  const figure = bingoConfig?.bingo_figure;

  // El cartón completa la figura con lo que el jugador marcó y ya salió
  // (la misma regla que valida el servidor, más las marcas del jugador).
  const figureReady = useMemo(() => {
    const indexes = figure?.index_to_validate || [];
    if (!indexes.length || !bingoCard) return false;
    const drawn = new Set(ballotsHistory.map(String));
    return indexes.every((i) => {
      const cell = bingoCard[i];
      return !!cell && (cell.value === "Disabled" || (cell.isMarked && drawn.has(String(cell._id))));
    });
  }, [figure, bingoCard, ballotsHistory]);

  const closeSpotlight = useCallback(() => setSpotlight(null), []);

  // El cartón se ajusta al espacio que queda en pantalla: siempre se ve completo.
  const isMobile = useIsMobile();
  const fullscreen = useFullscreen();
  const [sheetOpen, setSheetOpen] = useState(false);
  const cardAreaRef = useRef(null);
  const cardRef = useRef(null);
  const cardWidth = useFitWidth(cardAreaRef, cardRef, { ready: Boolean(bingoConfig) });

  if (mustJoinFirst) {
    return <Navigate to={`/jugar?codigo=${encodeURIComponent(bingoCode)}`} replace />;
  }

  if (notFound) {
    return (
      <div
        className="flex min-h-[calc(100dvh-4rem)] flex-col items-center justify-center gap-4 px-4 text-center"
        style={stageBackgroundStyle()}
      >
        <p className="text-xl font-semibold text-white">No encontramos la sala «{bingoCode}».</p>
        <Link to="/jugar" className="rounded-xl bg-green-600 px-5 py-2.5 font-semibold text-white hover:bg-green-500">
          Probar con otro código
        </Link>
      </div>
    );
  }

  const gameStarted = ballotsHistory.length > 0;
  const total = bingoConfig?.bingo_values?.length || 0;
  const hint = figureReady
    ? "¡Completaste la figura! Canta ya."
    : "Marca las balotas que salgan y canta al completar la figura.";

  const bingoButton = (
    <motion.button
      type="button"
      onClick={handleBingoCall}
      disabled={myClaimPending || !bingoCard}
      whileTap={{ scale: 0.95 }}
      className={`relative w-full overflow-hidden rounded-2xl font-black uppercase tracking-wide shadow-2xl transition-colors disabled:cursor-not-allowed ${
        isMobile ? "py-3 text-2xl" : "py-4 text-3xl"
      } ${
        myClaimPending
          ? "bg-white/15 text-white/60"
          : figureReady
            ? "bg-gradient-to-b from-amber-300 to-orange-500 text-[#451a03] shadow-amber-500/40 ring-4 ring-amber-200/60"
            : "bg-gradient-to-b from-green-500 to-green-700 text-white shadow-green-900/40"
      }`}
    >
      {figureReady && !myClaimPending && (
        <span className="pointer-events-none absolute inset-y-0 left-0 w-1/3 animate-shine bg-gradient-to-r from-transparent via-white/60 to-transparent" />
      )}
      <span className="relative">{myClaimPending ? "Revisando…" : "¡Bingo!"}</span>
    </motion.button>
  );

  const actionClass =
    "flex items-center justify-center gap-1.5 rounded-xl bg-white/10 px-3.5 py-2 text-sm font-semibold text-white ring-1 ring-white/10 hover:bg-white/20 disabled:opacity-40";
  const cardActions = (
    <div className="flex flex-wrap justify-center gap-2">
      <button type="button" onClick={clearMarks} disabled={!bingoCard} className={actionClass}>
        <ArrowPathIcon className="h-4 w-4" />
        Limpiar marcas
      </button>
      {!gameStarted && (
        <button
          type="button"
          onClick={changeCardboard}
          disabled={!bingoCard}
          title="Solo antes de que salga la primera balota"
          className={actionClass}
        >
          <ArrowsRightLeftIcon className="h-4 w-4" />
          Cambiar cartón
        </button>
      )}
    </div>
  );

  const FullscreenIcon = fullscreen.active ? ArrowsPointingInIcon : ArrowsPointingOutIcon;

  return (
    <div
      className={`flex flex-col overflow-hidden text-white ${
        fullscreen.active ? "fixed inset-0 z-50" : "h-[calc(100dvh-4rem)]"
      }`}
      style={stageBackgroundStyle(bingoConfig?.bingo_appearance)}
    >
      <MessageDialog
        open={needsCardboardChoice}
        onNewCardboard={createNewCardboard}
        getExistingCardboard={getExistingCardboard}
      />
      <Toast toast={toast} top={fullscreen.active ? "top-3" : "top-20"} />
      <ClaimSpotlight
        claim={spotlight}
        onClose={closeSpotlight}
        isMe={spotlight?.isMe}
        appearance={bingoConfig?.bingo_appearance}
        cells={spotlight?.isMe && bingoCard ? bingoCard : undefined}
        figureIndexes={figure?.index_to_validate}
        winnerMs={spotlight?.isMe ? undefined : OTHER_WINNER_MS}
      />

      <div className="mx-auto grid min-h-0 w-full max-w-6xl flex-1 grid-rows-[minmax(0,1fr)] gap-4 px-2 pt-2 sm:px-4 sm:pt-3 lg:grid-cols-[minmax(0,1fr)_22rem] lg:pb-4">
        {/* Columna principal: balota actual + cartón (ocupa todo el alto disponible) */}
        <div className="flex min-h-0 min-w-0 flex-col gap-2 sm:gap-3">
          <div className="flex shrink-0 items-center justify-between gap-3 px-1">
            <div className="min-w-0">
              <h1 className="truncate text-base font-bold leading-tight sm:text-xl">{bingoConfig?.name || "Bingo"}</h1>
              {userNickname && <p className="truncate text-xs text-white/60 sm:text-sm">Jugando como {userNickname}</p>}
              {players > 0 && (
                <p className="flex items-center gap-1.5 text-xs text-white/60 sm:text-sm">
                  <span className="h-2 w-2 rounded-full bg-green-400" />
                  {players} {players === 1 ? "conectado" : "conectados"}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={fullscreen.toggle}
              title={fullscreen.active ? "Salir de pantalla completa" : "Pantalla completa"}
              aria-label={fullscreen.active ? "Salir de pantalla completa" : "Pantalla completa"}
              className="flex shrink-0 items-center gap-1.5 rounded-xl bg-white/10 p-2 text-sm font-semibold ring-1 ring-white/10 hover:bg-white/20 sm:px-3"
            >
              <FullscreenIcon className="h-5 w-5" />
              <span className="hidden sm:inline">{fullscreen.active ? "Salir" : "Pantalla completa"}</span>
            </button>
          </div>

          <NowPlaying
            current={current}
            previous={previous}
            drawnCount={ballotsHistory.length}
            total={total}
            figure={figure}
            compact={isMobile}
          />

          <div ref={cardAreaRef} className="flex min-h-0 flex-1 items-center justify-center overflow-hidden">
            {bingoConfig && (
              <div ref={cardRef} style={{ width: cardWidth ?? "100%" }}>
                <PlayerBingoCard
                  bingoCard={bingoCard}
                  rows={cardSide}
                  cols={cardSide}
                  bingoAppearance={bingoConfig.bingo_appearance}
                  onMarkSquare={handleMarkSquare}
                  cardboardCode={cardboardCode}
                  fluid
                />
              </div>
            )}
          </div>

          <div className="hidden shrink-0 lg:block">{cardActions}</div>
        </div>

        {/* Columna lateral (escritorio): cantar, balotas que salieron, actividad */}
        <aside className="hidden min-h-0 flex-col gap-4 overflow-y-auto pr-1 lg:flex">
          <div className="shrink-0">
            {bingoButton}
            <p className="mt-2 text-center text-xs text-white/50">{hint}</p>
          </div>
          <Panel title={`Han salido · ${ballotsHistory.length}`}>
            <DrawnBallots ballots={drawnBallots} />
          </Panel>
          <Panel title="Actividad">
            <ActivityFeed logs={logs} />
          </Panel>
        </aside>
      </div>

      {/* Celulares: barra inferior con cantar y el resto en un panel */}
      <div className="flex shrink-0 items-stretch gap-2 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 lg:hidden">
        <button
          type="button"
          onClick={() => setSheetOpen(true)}
          aria-label="Balotas y opciones"
          className="relative flex w-16 shrink-0 flex-col items-center justify-center gap-0.5 rounded-2xl bg-white/10 text-white ring-1 ring-white/10"
        >
          <Squares2X2Icon className="h-5 w-5" />
          <span className="text-[10px] font-semibold">Balotas</span>
          {gameStarted && (
            <span className="absolute -right-1 -top-1 min-w-[1.25rem] rounded-full bg-amber-400 px-1 text-xs font-bold text-[#451a03]">
              {ballotsHistory.length}
            </span>
          )}
        </button>
        <div className="flex-1">{bingoButton}</div>
      </div>

      <Sheet open={sheetOpen && isMobile} onClose={() => setSheetOpen(false)} title={`Han salido · ${ballotsHistory.length}`}>
        <DrawnBallots ballots={drawnBallots} />
        <p className="mt-4 text-center text-xs text-white/50">{hint}</p>
        <div className="mt-4">{cardActions}</div>
        <h3 className="mb-2 mt-6 text-xs font-semibold uppercase tracking-[0.2em] text-white/50">Actividad</h3>
        <ActivityFeed logs={logs} />
      </Sheet>
    </div>
  );
};
