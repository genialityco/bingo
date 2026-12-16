import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowPathIcon,
  CursorArrowRaysIcon,
  PauseIcon,
  PlayIcon,
  SparklesIcon,
  SpeakerWaveIcon,
  SpeakerXMarkIcon,
  Squares2X2Icon,
  TrophyIcon,
} from "@heroicons/react/24/solid";
import { useAuth } from "../../context/AuthContext";
import { stageBackgroundStyle } from "../../utils/stageBackground";
import { dealCard } from "../../utils/dealCard";
import { figureImage } from "../../utils/figureImage";
import { shuffle } from "../../utils/AuxiliaryFunctions";
import { buildBallots } from "../customizeBingoView/editorUtils";
import { CLAIM } from "../../components/Bingo/ballUtils";
import { ClaimSpotlight } from "../../components/Bingo/Claims";
import { PlayerBingoCard } from "../playerBingoView/components/PlayerBingoCard";
import {
  ActivityFeed,
  BingoButton,
  DrawnBallots,
  NowPlaying,
  Panel,
  Sheet,
  Toast,
} from "../playerBingoView/components/GamePanels";
import { useFitWidth, useIsMobile } from "../playerBingoView/components/useCardLayout";
import { useGameSounds } from "../playerBingoView/components/useGameSounds";
import { useDrawSounds } from "../bingoControlPanelView/components/useDrawSounds";

// /prueba — Partida de prueba automática para quien llega por primera vez.
// Todo ocurre en el navegador: no hay cuenta, servidor ni sala. Las balotas
// salen solas y la página explica cada paso (marcar, completar la figura, cantar).

const SIDE = 5;
const FREE_CELLS = [{ position: 12, default_image: "" }];
const VALUES = buildBallots("bingo", 75, SIDE, [12]).map((b, i) => ({ ...b, _id: `prueba-${i + 1}` }));
const BY_ID = new Map(VALUES.map((v) => [v._id, v]));
const CORNERS = [0, SIDE - 1, SIDE * (SIDE - 1), SIDE * SIDE - 1];
const FIGURE = {
  _id: "cuatro-esquinas",
  title: "Cuatro esquinas",
  index_to_validate: CORNERS,
  image: figureImage(SIDE, CORNERS),
};
const GAME_NAME = "Bingo Kinemo";
// Título del cartón: franja con el nombre del juego (SVG, sin subir imágenes).
const titleBanner = (text) => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 96"><defs><linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="#1e3a8a"/><stop offset="1" stop-color="#6d28d9"/></linearGradient></defs><rect width="600" height="96" fill="url(#g)"/><text x="300" y="64" text-anchor="middle" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="46" letter-spacing="3" fill="#fde047">${text.toUpperCase()}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
};
// Cartón tradicional: título, fila B-I-N-G-O (cada letra del color de sus balotas) y centro libre.
const APPEARANCE = {
  banner: titleBanner(GAME_NAME),
  free_cell_text: "Libre",
  grid_style: {
    header_enabled: true,
    header_text: "BINGO",
    header_colors: ["#2563eb", "#dc2626", "#7c3aed", "#16a34a", "#ea580c"],
  },
};
const CARD_CODE = "KINEMO";

const SPEEDS = [
  { id: "slow", label: "Lento", ms: 6500 },
  { id: "normal", label: "Normal", ms: 4500 },
  { id: "fast", label: "Rápido", ms: 2500 },
];
// Las balotas de la figura salen entre estas posiciones: la partida dura un par de minutos.
const FIGURE_BALLS_BETWEEN = [2, 16];
const VALIDATE_MS = 2500;
const PREVIOUS_SHOWN = 5;

// Jugadores simulados, para que se vea cómo es una sala con más gente.
const BOTS = ["Ana", "Carlos", "Luisa", "Andrés", "Sofía"];
const BOT_CLAIM_AT = 7; // después de esta balota, "Carlos" canta bingo antes de tiempo

// Orden del sorteo: al azar, pero con las balotas de la figura del jugador dentro
// de las primeras para que pueda ganar pronto.
const planDraws = (card) => {
  const figureIds = shuffle(
    CORNERS.map((i) => card[i]).filter((c) => c.value !== "Disabled" && c._id).map((c) => c._id)
  );
  const order = shuffle(VALUES.map((v) => v._id).filter((id) => !figureIds.includes(id)));
  const [from, to] = FIGURE_BALLS_BETWEEN;
  const slots = shuffle(Array.from({ length: to - from + 1 }, (_, i) => from + i))
    .slice(0, figureIds.length)
    .sort((a, b) => a - b);
  slots.forEach((slot, i) => order.splice(slot, 0, figureIds[i]));
  return order;
};

const newGame = () => {
  const card = dealCard(VALUES, FREE_CELLS, SIDE);
  return { card, order: planDraws(card), id: Date.now() };
};

export const DemoGame = () => {
  const { isOrganizer } = useAuth();
  const createPath = isOrganizer ? "/organizador" : "/organizador/registro";
  const isMobile = useIsMobile();
  const drawSounds = useDrawSounds();
  const drawSoundsRef = useRef(drawSounds);
  drawSoundsRef.current = drawSounds;
  const playGameSound = useGameSounds();
  const sound = (name) => !drawSounds.muted && playGameSound(name);

  const [game, setGame] = useState(newGame);
  const [phase, setPhase] = useState("intro"); // intro | playing | won
  const [marks, setMarks] = useState(() => new Set());
  const [drawn, setDrawn] = useState(0);
  const [paused, setPaused] = useState(false);
  const [speed, setSpeed] = useState("normal");
  const [spotlight, setSpotlight] = useState(null);
  const [logs, setLogs] = useState([]);
  const [toast, setToast] = useState(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  const timersRef = useRef([]);
  const later = useCallback((fn, ms) => {
    timersRef.current.push(setTimeout(fn, ms));
  }, []);
  const clearTimers = () => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
  };
  useEffect(() => clearTimers, []);

  const showToast = useCallback(
    (message, tone = "info", ms = 3500) => {
      const id = Date.now();
      setToast({ id, message, tone });
      later(() => setToast((t) => (t?.id === id ? null : t)), ms);
    },
    [later]
  );
  const addLog = useCallback((message) => setLogs((prev) => [...prev, message]), []);

  // --- Estado derivado ---
  const card = useMemo(
    () => game.card.map((cell, i) => (cell.value === "Disabled" ? cell : { ...cell, isMarked: marks.has(i) })),
    [game.card, marks]
  );
  const drawnIds = useMemo(() => game.order.slice(0, drawn), [game.order, drawn]);
  const drawnSet = useMemo(() => new Set(drawnIds), [drawnIds]);
  const drawnBallots = useMemo(() => drawnIds.map((id) => BY_ID.get(id)), [drawnIds]);
  const current = drawnBallots[drawnBallots.length - 1] || null;
  const previous = drawnBallots.slice(-1 - PREVIOUS_SHOWN, -1).reverse();

  const cornerDone = (i) => card[i].value === "Disabled" || (card[i].isMarked && drawnSet.has(card[i]._id));
  const doneCount = CORNERS.filter(cornerDone).length;
  const figureReady = doneCount === CORNERS.length;
  const outOfBalls = drawn >= game.order.length;

  // --- Sorteo automático ---
  // Se detiene en pausa, mientras se revisa un ¡Bingo! y cuando el cartón ya completa
  // la figura (así quien está aprendiendo tiene tiempo de cantar).
  const stopped = phase !== "playing" || paused || !!spotlight || figureReady || outOfBalls;
  const speedMs = SPEEDS.find((s) => s.id === speed).ms;
  useEffect(() => {
    if (stopped) return;
    const t = setTimeout(() => setDrawn((d) => d + 1), drawn === 0 ? 1500 : speedMs);
    return () => clearTimeout(t);
  }, [stopped, drawn, speedMs]);

  // Sonido y eventos simulados al salir cada balota.
  useEffect(() => {
    if (!drawn) return;
    drawSoundsRef.current.reveal();
    if (drawn === BOT_CLAIM_AT) {
      showToast("Carlos cantó ¡Bingo!, pero le faltaba. ¡Seguimos!", "info", 4500);
      addLog("Carlos cantó bingo antes de tiempo: le faltaba.");
    }
  }, [drawn, showToast, addLog]);

  // --- Acciones ---
  const start = () => {
    setPhase("playing");
    addLog(`Entraste a ${GAME_NAME}.`);
    BOTS.forEach((name, i) => later(() => addLog(`${name} entró a la sala.`), 700 + i * 900));
    sound("start");
  };

  const restart = () => {
    clearTimers();
    setGame(newGame());
    setMarks(new Set());
    setDrawn(0);
    setPaused(false);
    setSpotlight(null);
    setLogs([]);
    setToast(null);
    setPhase("intro");
  };

  const markCell = (cell, index) => {
    if (phase !== "playing" || cell.value === "Disabled") return;
    setMarks((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  };

  const callBingo = () => {
    if (spotlight || phase !== "playing") return;
    const won = figureReady;
    const claim = { user: "Tú", isMe: true, cardboardCode: CARD_CODE };
    sound("validating");
    setSpotlight({ ...claim, status: CLAIM.VALIDATING });
    addLog("Cantaste bingo.");
    later(() => {
      if (won) {
        drawSounds.winner();
        navigator.vibrate?.([120, 60, 120, 60, 300]);
        setPhase("won");
        setSpotlight({ ...claim, status: CLAIM.WINNER });
        addLog("¡Ganaste el bingo!");
      } else {
        sound("noWin");
        setSpotlight({ ...claim, status: CLAIM.NOT_YET });
        addLog("Tu cartón aún no completa la figura.");
      }
    }, VALIDATE_MS);
  };

  const closeSpotlight = useCallback(() => setSpotlight((s) => (s?.status === CLAIM.WINNER ? s : null)), []);

  // --- Pista según el momento de la partida ---
  const hint = (() => {
    if (phase === "won") return { tone: "success", text: "¡Así se juega! Ahora puedes crear tu propio bingo." };
    if (figureReady) return { tone: "success", text: "¡Completaste las cuatro esquinas! Presiona ¡Bingo! para ganar." };
    const missed = card.find((c) => c._id && !c.isMarked && drawnSet.has(c._id) && c._id !== current?._id);
    if (!current)return { tone: "info", text: "Las balotas salen solas cada pocos segundos. ¡Atento a tu cartón!" };
    const onCard = card.find((c) => c._id === current._id);
    if (onCard && !onCard.isMarked)
      return { tone: "action", text: `¡Salió la ${current.ballot_value} y la tienes! Toca el ${current.carton_value} en la columna ${current.ballot_value[0]}.` };
    if (missed) return { tone: "warning", text: `Ojo: ya salió la ${BY_ID.get(missed._id).ballot_value} y está en tu cartón sin marcar.` };
    if (onCard) {
      const left = CORNERS.length - doneCount;
      return {
        tone: "success",
        text: `¡Bien! Marcaste el ${current.carton_value}. ${left === 1 ? "Te falta 1 esquina." : `Te faltan ${left} esquinas.`}`,
      };
    }
    if (outOfBalls) return { tone: "warning", text: "Salieron todas las balotas. Marca las que tengas o empieza otra partida." };
    return { tone: "info", text: `La ${current.ballot_value} no está en tu cartón. Espera la siguiente.` };
  })();

  // --- Diseño ---
  const cardAreaRef = useRef(null);
  const cardRef = useRef(null);
  const cardWidth = useFitWidth(cardAreaRef, cardRef);

  const actionClass =
    "flex items-center justify-center gap-1.5 rounded-xl bg-white/10 px-3 py-2 text-sm font-semibold text-white ring-1 ring-white/10 hover:bg-white/20 disabled:opacity-40";

  const speedControl = (
    <div className="flex items-center justify-between gap-3">
      <span className="text-sm text-white/70">Velocidad</span>
      <div className="inline-flex rounded-xl bg-white/10 p-1" role="radiogroup" aria-label="Velocidad del sorteo">
        {SPEEDS.map((s) => (
          <button
            key={s.id}
            type="button"
            role="radio"
            aria-checked={speed === s.id}
            onClick={() => setSpeed(s.id)}
            className={`rounded-lg px-3 py-1 text-sm font-semibold transition ${
              speed === s.id ? "bg-white text-gray-900" : "text-white/70 hover:text-white"
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>
    </div>
  );

  const createCta = (
    <Panel className="!bg-indigo-600/30 ring-indigo-300/30">
      <p className="font-bold">¿Te gustó?</p>
      <p className="mt-1 text-sm text-white/80">
        Crea tu bingo gratis, comparte el código y dirige la partida en vivo.
      </p>
      <Link
        to={createPath}
        className="mt-3 flex items-center justify-center gap-2 rounded-xl bg-indigo-500 px-4 py-2.5 font-semibold text-white hover:bg-indigo-400"
      >
        <SparklesIcon className="h-5 w-5" />
        Crear mi bingo
      </Link>
    </Panel>
  );

  const HINT_COLORS = {
    info: "bg-white/10 text-white/90",
    action: "bg-amber-400 text-[#451a03] font-bold",
    success: "bg-green-600/90 text-white font-semibold",
    warning: "bg-orange-500/90 text-white font-semibold",
  };

  return (
    <div className="relative flex h-[calc(100dvh-4rem)] flex-col overflow-hidden text-white" style={stageBackgroundStyle()}>
      <Toast toast={toast} />
      <ClaimSpotlight
        claim={spotlight}
        onClose={closeSpotlight}
        isMe
        appearance={APPEARANCE}
        cells={card}
        figureIndexes={CORNERS}
        validationMs={VALIDATE_MS}
        winnerActions={
          <>
            <button
              type="button"
              onClick={restart}
              className="rounded-xl bg-white/10 px-5 py-2.5 font-semibold text-white hover:bg-white/20"
            >
              Jugar otra vez
            </button>
            <Link to={createPath} className="rounded-xl bg-white px-5 py-2.5 font-semibold text-gray-900 hover:bg-white/90">
              Crear mi bingo
            </Link>
          </>
        }
      />

      <div className="mx-auto grid min-h-0 w-full max-w-6xl flex-1 grid-rows-[minmax(0,1fr)] gap-4 px-2 pt-2 sm:px-4 sm:pt-3 lg:grid-cols-[minmax(0,1fr)_22rem] lg:pb-4">
        <div className="flex min-h-0 min-w-0 flex-col gap-2 sm:gap-3">
          <div className="flex shrink-0 items-center justify-between gap-3 px-1">
            <div className="min-w-0">
              <h1 className="flex items-center gap-2 truncate text-base font-bold leading-tight sm:text-xl">
                {GAME_NAME}
                <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#451a03]">
                  Práctica
                </span>
              </h1>
              <p className="truncate text-xs text-white/60 sm:text-sm">Las balotas salen solas · sin registro</p>
            </div>
            <div className="flex shrink-0 gap-2">
              <button
                type="button"
                onClick={drawSounds.toggle}
                aria-label={drawSounds.muted ? "Activar sonido" : "Silenciar"}
                title={drawSounds.muted ? "Activar sonido" : "Silenciar"}
                className={actionClass}
              >
                {drawSounds.muted ? <SpeakerXMarkIcon className="h-5 w-5" /> : <SpeakerWaveIcon className="h-5 w-5" />}
              </button>
              {phase === "playing" && (
                <button
                  type="button"
                  onClick={() => setPaused((p) => !p)}
                  aria-label={paused ? "Seguir" : "Pausar"}
                  className={actionClass}
                >
                  {paused ? <PlayIcon className="h-5 w-5" /> : <PauseIcon className="h-5 w-5" />}
                  <span className="hidden sm:inline">{paused ? "Seguir" : "Pausar"}</span>
                </button>
              )}
              {phase !== "intro" && (
                <button type="button" onClick={restart} aria-label="Empezar de nuevo" className={actionClass}>
                  <ArrowPathIcon className="h-5 w-5" />
                  <span className="hidden sm:inline">De nuevo</span>
                </button>
              )}
            </div>
          </div>

          <NowPlaying
            current={current}
            previous={previous}
            drawnCount={drawn}
            total={VALUES.length}
            figure={FIGURE}
            compact={isMobile}
          />

          {/* Pista: qué hacer ahora */}
          <AnimatePresence mode="wait" initial={false}>
            <motion.p
              key={hint.text}
              role="status"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, transition: { duration: 0.1 } }}
              className={`shrink-0 rounded-2xl px-4 py-2 text-center text-sm sm:text-base ${HINT_COLORS[hint.tone]}`}
            >
              {paused && phase === "playing" ? "Partida en pausa. Presiona «Seguir» cuando quieras." : hint.text}
            </motion.p>
          </AnimatePresence>

          <div ref={cardAreaRef} className="flex min-h-0 flex-1 items-center justify-center overflow-hidden">
            <div ref={cardRef} style={{ width: cardWidth ?? "100%" }}>
              <PlayerBingoCard
                bingoCard={card}
                rows={SIDE}
                cols={SIDE}
                bingoAppearance={APPEARANCE}
                onMarkSquare={markCell}
                cardboardCode={CARD_CODE}
                fluid
              />
            </div>
          </div>
        </div>

        <aside className="hidden min-h-0 flex-col gap-4 overflow-y-auto pr-1 lg:flex">
          <div className="shrink-0">
            <BingoButton
              onClick={callBingo}
              disabled={phase !== "playing" || !!spotlight}
              pending={spotlight?.status === CLAIM.VALIDATING}
              ready={figureReady && phase === "playing"}
              large
            />
            <p className="mt-2 text-center text-xs text-white/50">
              Figura: {doneCount} de {CORNERS.length} esquinas
            </p>
          </div>
          <Panel>{speedControl}</Panel>
          {createCta}
          <Panel title={`Han salido · ${drawn}`}>
            <DrawnBallots ballots={drawnBallots} />
          </Panel>
          <Panel title="Actividad (simulada)">
            <ActivityFeed logs={logs} />
          </Panel>
        </aside>
      </div>

      {/* Celulares: barra inferior */}
      <div className="flex shrink-0 items-stretch gap-2 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 lg:hidden">
        <button
          type="button"
          onClick={() => setSheetOpen(true)}
          aria-label="Balotas y opciones"
          className="relative flex w-16 shrink-0 flex-col items-center justify-center gap-0.5 rounded-2xl bg-white/10 text-white ring-1 ring-white/10"
        >
          <Squares2X2Icon className="h-5 w-5" />
          <span className="text-[10px] font-semibold">Balotas</span>
          {drawn > 0 && (
            <span className="absolute -right-1 -top-1 min-w-[1.25rem] rounded-full bg-amber-400 px-1 text-xs font-bold text-[#451a03]">
              {drawn}
            </span>
          )}
        </button>
        <div className="flex-1">
          <BingoButton
            onClick={callBingo}
            disabled={phase !== "playing" || !!spotlight}
            pending={spotlight?.status === CLAIM.VALIDATING}
            ready={figureReady && phase === "playing"}
          />
        </div>
      </div>

      <Sheet open={sheetOpen && isMobile} onClose={() => setSheetOpen(false)} title={`Han salido · ${drawn}`}>
        <DrawnBallots ballots={drawnBallots} />
        <div className="mt-5">{speedControl}</div>
        <div className="mt-5">{createCta}</div>
        <h3 className="mb-2 mt-6 text-xs font-semibold uppercase tracking-[0.2em] text-white/50">Actividad (simulada)</h3>
        <ActivityFeed logs={logs} />
      </Sheet>

      {/* Bienvenida: cómo se juega, en tres pasos */}
      <AnimatePresence>
        {phase === "intro" && (
          <motion.div
            className="absolute inset-0 z-40 flex items-center justify-center overflow-y-auto bg-[#0a0e1f]/75 p-4 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              className="w-full max-w-lg rounded-3xl bg-gradient-to-b from-[#1e2547] to-[#0f1430] p-6 shadow-2xl ring-1 ring-white/10 sm:p-8"
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0 }}
            >
              <h2 className="text-2xl font-black sm:text-3xl">¿Cómo se juega?</h2>
              <p className="mt-1 text-white/70">Una partida de práctica de un par de minutos. Nadie más te ve.</p>
              <ol className="mt-6 flex flex-col gap-4">
                <Step n={1} icon={<span className="text-lg font-black">B7</span>} title="Salen balotas solas">
                  Cada pocos segundos sale una balota con su letra y número: B1 a B15, I16 a I30, N31 a N45, G46 a G60 y O61 a O75.
                </Step>
                <Step n={2} icon={<CursorArrowRaysIcon className="h-6 w-6" />} title="Marca tu cartón">
                  Busca el número en la columna de su letra (la I25 va en la columna I). Si lo tienes, tócalo para marcarlo.
                </Step>
                <Step
                  n={3}
                  icon={<img src={FIGURE.image} alt="" className="h-8 w-8 rounded" />}
                  title="Completa la figura y canta"
                >
                  En esta partida se gana con las <strong>cuatro esquinas</strong>. Al completarlas, presiona{" "}
                  <strong>¡Bingo!</strong>
                </Step>
              </ol>
              <button
                type="button"
                onClick={start}
                autoFocus
                className="mt-7 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-green-500 to-green-700 py-3.5 text-lg font-bold shadow-lg shadow-green-900/40 hover:brightness-110"
              >
                <PlayIcon className="h-6 w-6" />
                Empezar partida
              </button>
              <p className="mt-3 text-center text-xs text-white/50">
                <TrophyIcon className="mr-1 inline h-3.5 w-3.5 text-amber-300" />
                Activa el sonido para vivirlo como en una sala real.
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

const Step = ({ n, icon, title, children }) => (
  <li className="flex gap-4">
    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/10 ring-1 ring-white/15">
      {icon}
    </span>
    <span>
      <span className="block font-bold">
        <span className="text-amber-300">{n}.</span> {title}
      </span>
      <span className="block text-sm text-white/70">{children}</span>
    </span>
  </li>
);
