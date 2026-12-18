import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import io from "socket.io-client";
import {
  ArrowLeftIcon,
  ArrowPathIcon,
  ArrowsPointingInIcon,
  ArrowsPointingOutIcon,
  CheckIcon,
  ClockIcon,
  LinkIcon,
  MagnifyingGlassIcon,
  PencilSquareIcon,
  SpeakerWaveIcon,
  SpeakerXMarkIcon,
  UserGroupIcon,
} from "@heroicons/react/24/outline";
import bingoServices from "../../services/bingoService";
import bingoCardboardService from "../../services/bingoCardboardService";
import bingoFigureServices from "../../services/bingoFigureServices";
import { useLoading } from "../../context/LoadingContext";
import { stageBackgroundStyle } from "../../utils/stageBackground";
import { SelectFigure } from "./components/SelectFigure";
import { StageAnimation } from "./components/StageAnimation";
import { DrawStage } from "./components/DrawStage";
import { useDrawSounds } from "./components/useDrawSounds";
import { BallotBoard } from "./components/BallotBoard";
import { ClaimSpotlight, ClaimsList } from "../../components/Bingo/Claims";
import { claimFromEvent, claimKey, orderClaims, rankedWinners } from "../../components/Bingo/claimUtils";
import { JoinQr, JoinQrScreen } from "../../components/Bingo/JoinQr";
import { PoweredBy } from "../../components/Brand";
import { syncCard } from "../../utils/cardValues";
import { CLAIM } from "../../components/Bingo/ballUtils";
import { BingoCardDialog, BingoCardSearchDialog } from "./components/BingoCardDialog";
import { ElasticPulse, GameBanner } from "../../components/Bingo/GameMoment";
import { MOMENT, useGameMoment } from "../../components/Bingo/useGameMoment";

const SOCKET_SERVER_URL = import.meta.env.VITE_SOCKET_SERVER_URL;

const noLoading = () => {};
const claimsKey = (bingoId) => `bingoClaims:${bingoId}`;

const Panel = ({ title, action, children, className = "" }) => (
  <section className={`rounded-3xl bg-ink-950/45 p-4 ring-1 ring-white/10 backdrop-blur-md ${className}`}>
    {(title || action) && (
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-white/50">{title}</h2>
        {action}
      </div>
    )}
    {children}
  </section>
);

const IconButton = ({ label, onClick, children, as: As = "button", ...rest }) => (
  <As
    type={As === "button" ? "button" : undefined}
    onClick={onClick}
    title={label}
    aria-label={label}
    className="flex h-10 w-10 items-center justify-center rounded-xl text-white/70 transition hover:bg-white/10 hover:text-white"
    {...rest}
  >
    {children}
  </As>
);

// /organizador/bingos/:id/jugar — pantalla del anfitrión, pensada para compartirse
// en una videollamada: sin encabezado de la app, oscura y a pantalla completa.
export const BingoControlPanel = () => {
  const { bingoId } = useParams();
  const { showLoading, hideLoading } = useLoading();

  const [bingo, setBingo] = useState(null);
  const [figures, setFigures] = useState([]);
  const [selectedFigure, setSelectedFigure] = useState(null);
  const [history, setHistory] = useState([]); // ids de balotas en orden de salida
  const [claims, setClaims] = useState([]);
  const [spotlight, setSpotlight] = useState(null);
  const [viewCode, setViewCode] = useState(null);
  const [winnerCells, setWinnerCells] = useState(null);
  const [qrOpen, setQrOpen] = useState(false);
  const [players, setPlayers] = useState(null); // jugadores conectados (null: aún no se sabe)
  const sounds = useDrawSounds();
  // Por ref: silenciar no debe reconectar el socket.
  const soundsRef = useRef(sounds);
  soundsRef.current = sounds;
  const [searchOpen, setSearchOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [error, setError] = useState("");
  // Letrero y rebote al entrar, al salir la primera balota y al reiniciar.
  const { moment, trigger } = useGameMoment();

  const loadBingo = useCallback(async () => {
    try {
      const data = await bingoServices.getBingoById(bingoId, showLoading, hideLoading);
      setBingo(data);
      setHistory(data.history_of_ballots || []);
      trigger(MOMENT.ENTER, { title: data.name || "¡Bingo!", eyebrow: "En vivo" });
      setSelectedFigure(data.bingo_figure?._id || data.bingo_figure || null);
      setFigures(await bingoFigureServices.getAllFigures());
    } catch (err) {
      console.error(err);
      setError("No se pudo cargar el bingo.");
    }
  }, [bingoId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    loadBingo();
  }, [loadBingo]);

  // Solicitudes de bingo guardadas por sala (sobreviven a recargar la página).
  useEffect(() => {
    try {
      setClaims(JSON.parse(localStorage.getItem(claimsKey(bingoId))) || []);
    } catch {
      setClaims([]);
    }
  }, [bingoId]);

  const saveClaims = (next) => {
    localStorage.setItem(claimsKey(bingoId), JSON.stringify(next));
    return next;
  };

  const claimsRef = useRef(claims);
  claimsRef.current = claims;

  const onSangBingo = useCallback((data) => {
    const event = claimFromEvent(data);
    // Lo que no trae el evento (p. ej. el puesto mientras se valida) se conserva.
    const known = Object.fromEntries(Object.entries(event).filter(([, v]) => v != null));
    const list = claimsRef.current;
    const same = (c) => claimKey(c) === claimKey(event);
    const old = list.find(same);
    const claim = { ...old, ...known };
    // La ref se adelanta al render: dos eventos seguidos no se pisan.
    claimsRef.current = old ? list.map((c) => (same(c) ? claim : c)) : [...list, claim];
    setClaims(saveClaims(claimsRef.current));
    if (claim.status === CLAIM.WINNER) soundsRef.current.winner();
    setSpotlight((prev) => {
      if (!prev || claimKey(prev) === claimKey(claim)) return claim;
      // El ganador en pantalla se queda: los que cantaron después aparecen en su celebración.
      if (prev.status === CLAIM.WINNER) return prev;
      // Si cantan varios a la vez, se muestra al primero (los demás, en la cola).
      if (prev.status === CLAIM.VALIDATING && claim.status === CLAIM.VALIDATING) return prev;
      return claim;
    });
  }, [bingoId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Sala en tiempo real: "¡Bingo!" de los jugadores y balotas (por si se saca desde otro dispositivo).
  useEffect(() => {
    if (!bingoId) return;
    const socket = io(SOCKET_SERVER_URL, { transports: ["websocket"], reconnectionDelayMax: 10000 });
    socket.on("connect", () =>
      socket.emit("joinBingo", { bingoId }, (state) => {
        if (state?.ok) setPlayers(state.players ?? null);
      })
    );
    socket.on("playersCount", (data) => setPlayers(data.count));
    socket.on("sangBingo", onSangBingo);
    socket.on("ballotsUpdate", (data) => {
      // Valores o apariencia editados (p. ej. desde otra pestaña).
      if (data?.configChanged) {
        bingoServices.getBingoById(bingoId).then(setBingo).catch(console.error);
      }
      // Al cambiar el tamaño del cartón, el servidor también cambia la figura.
      if (data?.figureChanged) setSelectedFigure(data.bingo_figure);
      const next = data?.history_of_ballots;
      if (!Array.isArray(next)) return;
      // Ignorar el eco de nuestra propia balota: mismo historial, sin re-render.
      setHistory((prev) =>
        prev.length === next.length && prev.every((id, i) => id === String(next[i])) ? prev : next.map(String)
      );
    });
    return () => socket.disconnect();
  }, [bingoId, onSangBingo]);

  useEffect(() => {
    const onChange = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const values = useMemo(() => bingo?.bingo_values || [], [bingo]);
  const byId = useMemo(() => new Map(values.map((v) => [v._id, v])), [values]);
  const drawnBallots = useMemo(() => history.map((id) => byId.get(id)).filter(Boolean), [history, byId]);
  const remaining = useMemo(() => {
    const drawn = new Set(history);
    return values.filter((v) => !drawn.has(v._id));
  }, [values, history]);
  const current = drawnBallots[drawnBallots.length - 1] || null;

  // Cartón del ganador para la celebración; si no se puede cargar, se celebra sin él.
  const winnerCode = spotlight?.status === CLAIM.WINNER ? spotlight.cardboardCode : null;
  useEffect(() => {
    setWinnerCells(null);
    if (!winnerCode) return;
    let stale = false;
    bingoCardboardService
      .findCardboardsByFields({ bingoId, cardboard_code: winnerCode }, noLoading, noLoading)
      .then((res) => !stale && setWinnerCells(res?.data?.[0]?.game_card_values || null));
    return () => {
      stale = true;
    };
  }, [bingoId, winnerCode]);
  const winnerCard = useMemo(() => {
    if (!winnerCells) return undefined;
    const drawn = new Set(history);
    return syncCard(winnerCells, values).map((c) => ({ ...c, isMarked: drawn.has(String(c._id)) }));
  }, [winnerCells, values, history]);
  const figureIndexes = figures.find((f) => f._id === selectedFigure)?.index_to_validate;

  const onPick = useCallback(
    async (ballot) => {
      setHistory((prev) => [...prev, ballot._id]);
      try {
        await bingoServices.addBallotToHistory(bingoId, ballot._id);
      } catch (err) {
        console.error(err);
        setHistory((prev) => prev.filter((id) => id !== ballot._id));
        setError("No se pudo guardar la balota. Revisa tu conexión e inténtalo de nuevo.");
      }
    },
    [bingoId]
  );

  // Primera balota sacada aquí: el letrero sale antes del sorteo (DrawStage espera).
  const startedRef = useRef(false);
  const onStart = useCallback(() => {
    startedRef.current = true;
    trigger(MOMENT.START);
    soundsRef.current.start();
  }, [trigger]);

  // Empezó (desde otro dispositivo) o se reinició la partida: lo dice el historial.
  const prevLengthRef = useRef(null);
  useEffect(() => {
    if (!bingo) return;
    const prev = prevLengthRef.current;
    prevLengthRef.current = history.length;
    if (prev === null) return;
    if (prev === 0 && history.length > 0 && !startedRef.current) {
      trigger(MOMENT.START);
      soundsRef.current.start();
    } else if (prev > 0 && history.length === 0) {
      trigger(MOMENT.RESTART);
      soundsRef.current.restart();
    }
    if (history.length === 0) startedRef.current = false;
  }, [history.length, bingo, trigger]);

  const restart = async () => {
    if (!window.confirm("¿Reiniciar el bingo? Empieza una partida nueva; esta queda guardada en el histórico. Si cambiaste el cartón o las balotas, los jugadores reciben cartones nuevos.")) return;
    try {
      await bingoServices.updateBingo(bingoId, { history_of_ballots: [] }, showLoading, hideLoading);
      setHistory([]);
      setClaims(saveClaims([]));
      setSpotlight(null);
    } catch (err) {
      console.error(err);
      setError("No se pudo reiniciar el bingo.");
    }
  };

  const joinUrl = bingo?.bingo_code
    ? `${window.location.origin}/jugar/${encodeURIComponent(bingo.bingo_code)}`
    : "";

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(joinUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("No se pudo copiar el enlace.");
    }
  };

  const toggleFullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.();
  };

  // Al cerrar un anuncio, si quedan cantos por validar se muestra el siguiente.
  const closeSpotlight = useCallback(
    () =>
      setSpotlight((prev) => {
        const pending = orderClaims(claimsRef.current).find(
          (c) => c.status === CLAIM.VALIDATING && (!prev || claimKey(c) !== claimKey(prev))
        );
        return pending || null;
      }),
    []
  );
  const validationQueue = useMemo(() => orderClaims(claims).filter((c) => c.status === CLAIM.VALIDATING), [claims]);
  const laterWinners = useMemo(() => {
    if (spotlight?.status !== CLAIM.WINNER) return [];
    const rank = spotlight.rank || 1;
    return rankedWinners(claims).filter((c) => c.rank > rank);
  }, [claims, spotlight]);
  const closeQr = useCallback(() => setQrOpen(false), []);

  const closeCardboard = useCallback(() => setViewCode(null), []);
  const closeSearch = useCallback(() => setSearchOpen(false), []);

  const viewCardboard = (code) => {
    setSpotlight(null);
    setViewCode(code);
  };

  return (
    <div
      className="isolate flex min-h-screen flex-col text-white lg:h-screen lg:overflow-hidden"
      style={stageBackgroundStyle(bingo?.bingo_appearance)}
    >
      <StageAnimation />
      {/* Barra superior: nombre, cómo unirse y herramientas del anfitrión */}
      <header className="flex flex-wrap items-center gap-x-6 gap-y-3 px-4 pt-4 sm:px-6">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <IconButton as={Link} to="/organizador" label="Volver a Mis bingos">
            <ArrowLeftIcon className="h-5 w-5" />
          </IconButton>
          <h1 className="truncate text-xl font-bold">{bingo?.name}</h1>
        </div>

        {players !== null && (
          <div
            title="Jugadores conectados a la sala"
            className="flex items-center gap-2.5 rounded-2xl bg-ink-950/45 px-4 py-2 ring-1 ring-white/10 backdrop-blur-md"
          >
            <UserGroupIcon className="h-6 w-6 text-green-400" />
            <div className="leading-tight">
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/50">Conectados</p>
              <p className="text-2xl font-black tabular-nums">{players}</p>
            </div>
          </div>
        )}

        {bingo?.bingo_code && (
          <div className="flex max-w-full items-center gap-4 rounded-2xl bg-ink-950/45 px-4 py-2 sm:px-5 ring-1 ring-white/10 backdrop-blur-md">
            <div className="min-w-0 text-right leading-tight">
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/50">Únete en</p>
              <p className="break-words text-sm font-semibold text-white/90 sm:text-base">{window.location.host}/jugar</p>
            </div>
            <div className="h-10 w-px bg-white/15" />
            <div className="leading-tight">
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/50">Código</p>
              <p className="font-mono text-2xl font-black tracking-[0.15em] sm:text-3xl sm:tracking-[0.25em] text-brand">{bingo.bingo_code}</p>
            </div>
            <button
              type="button"
              onClick={() => setQrOpen(true)}
              title="Mostrar el QR en grande"
              aria-label="Mostrar el código QR en grande"
              className="shrink-0 overflow-hidden rounded-lg transition hover:scale-105"
            >
              <JoinQr url={joinUrl} size={64} />
            </button>
          </div>
        )}

        <nav className="flex items-center gap-1 rounded-2xl bg-ink-950/45 px-1.5 py-1 ring-1 ring-white/10 backdrop-blur-md">
          <IconButton label={sounds.muted ? "Activar sonidos" : "Silenciar sonidos"} onClick={sounds.toggle}>
            {sounds.muted ? <SpeakerXMarkIcon className="h-5 w-5" /> : <SpeakerWaveIcon className="h-5 w-5" />}
          </IconButton>
          <IconButton label={copied ? "¡Enlace copiado!" : "Copiar enlace de invitación"} onClick={copyLink}>
            {copied ? <CheckIcon className="h-5 w-5 text-green-400" /> : <LinkIcon className="h-5 w-5" />}
          </IconButton>
          <IconButton label="Buscar un cartón" onClick={() => setSearchOpen(true)}>
            <MagnifyingGlassIcon className="h-5 w-5" />
          </IconButton>
          <IconButton as={Link} to={`/organizador/bingos/${bingoId}/historial`} label="Histórico de partidas">
            <ClockIcon className="h-5 w-5" />
          </IconButton>
          <IconButton label="Reiniciar bingo" onClick={restart}>
            <ArrowPathIcon className="h-5 w-5" />
          </IconButton>
          <IconButton as={Link} to={`/organizador/bingos/${bingoId}/editar`} label="Configurar bingo">
            <PencilSquareIcon className="h-5 w-5" />
          </IconButton>
          <IconButton label={fullscreen ? "Salir de pantalla completa" : "Pantalla completa"} onClick={toggleFullscreen}>
            {fullscreen ? <ArrowsPointingInIcon className="h-5 w-5" /> : <ArrowsPointingOutIcon className="h-5 w-5" />}
          </IconButton>
        </nav>
      </header>

      {error && (
        <div className="mx-4 mt-3 flex items-center justify-between rounded-xl bg-red-500/15 px-4 py-2 text-sm text-red-200 ring-1 ring-red-400/30 sm:mx-6">
          {error}
          <button type="button" onClick={() => setError("")} className="font-semibold hover:text-white">
            Cerrar
          </button>
        </div>
      )}

      <main className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] gap-4 p-4 sm:p-6 lg:grid-cols-[minmax(0,1fr)_minmax(22rem,34%)]">
        <ElasticPulse moment={moment} waitForEnter className="flex min-h-[32rem] flex-col">
          <Panel className="flex min-h-0 flex-1 flex-col">
            <DrawStage
              current={current}
              remaining={remaining}
              history={drawnBallots}
              drawnCount={history.length}
              total={values.length}
              onPick={onPick}
              sounds={sounds}
              joinUrl={joinUrl}
              onShowQr={() => setQrOpen(true)}
              logos={bingo?.bingo_appearance?.stage_logos}
              logosPlate={!!bingo?.bingo_appearance?.stage_logos_plate}
              onStart={onStart}
            />
          </Panel>
        </ElasticPulse>

        <div className="flex min-h-0 flex-col gap-4">
          <ElasticPulse moment={moment} waitForEnter delay={0.08}>
            <Panel>
              {bingo && (
                <SelectFigure
                  figures={figures}
                  selectedFigure={selectedFigure}
                  setSelectedFigure={setSelectedFigure}
                  bingo={bingo}
                  dimensions={bingo.dimensions}
                />
              )}
            </Panel>
          </ElasticPulse>

          <ElasticPulse moment={moment} waitForEnter delay={0.16} className="flex min-h-[14rem] flex-1 flex-col">
            <Panel title="Tablero" className="flex min-h-0 flex-1 flex-col">
              <div className="min-h-0 flex-1 overflow-y-auto">
                <BallotBoard values={values} drawnIds={history} />
              </div>
            </Panel>
          </ElasticPulse>

          <Panel
            title={`Cantos de bingo${claims.length ? ` · ${claims.length}` : ""}`}
            className="max-h-[42%] min-h-[8rem] overflow-y-auto"
            action={
              claims.length > 0 && (
                <button
                  type="button"
                  onClick={() => setClaims(saveClaims([]))}
                  className="text-xs font-semibold text-white/50 hover:text-white"
                >
                  Limpiar
                </button>
              )
            }
          >
            <ClaimsList claims={claims} onView={viewCardboard} />
          </Panel>
          <PoweredBy className="shrink-0 self-end" />
        </div>
      </main>

      <GameBanner moment={moment} />
      <ClaimSpotlight
        claim={spotlight}
        onClose={closeSpotlight}
        onView={winnerCard ? undefined : viewCardboard}
        appearance={bingo?.bingo_appearance}
        cells={winnerCard}
        figureIndexes={figureIndexes}
        queue={validationQueue}
        others={laterWinners}
      />
      {qrOpen && (
        <JoinQrScreen url={joinUrl} code={bingo.bingo_code} host={window.location.host} onClose={closeQr} />
      )}

      {viewCode && (
        <BingoCardDialog
          bingoId={bingoId}
          cardboardCode={viewCode}
          values={values}
          drawnIds={history}
          figureIndexes={figureIndexes}
          appearance={bingo?.bingo_appearance}
          onClose={closeCardboard}
        />
      )}
      {searchOpen && (
        <BingoCardSearchDialog
          bingoId={bingoId}
          values={values}
          drawnIds={history}
          figureIndexes={figureIndexes}
          appearance={bingo?.bingo_appearance}
          onClose={closeSearch}
        />
      )}
    </div>
  );
};
