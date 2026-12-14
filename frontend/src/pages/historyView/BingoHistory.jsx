import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Dialog } from "@material-tailwind/react";
import { ArrowLeftIcon, MagnifyingGlassIcon, TrophyIcon, XMarkIcon } from "@heroicons/react/24/solid";
import bingoServices from "../../services/bingoService";
import bingoRoundService from "../../services/bingoRoundService";
import BingoCardStatic from "../../components/BingoCard";
import { MiniBallot } from "../playerBingoView/components/GamePanels";

const CARDS_PAGE = 60;

const dateTime = (d) =>
  d ? new Date(d).toLocaleString("es", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "";
const time = (d) =>
  d ? new Date(d).toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "";
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

const Empty = ({ children }) => <p className="py-10 text-center text-sm text-gray-500">{children}</p>;

// Balotas en el orden en que salieron.
const Ballots = ({ ballots }) => (
  <ol className="grid grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] gap-2">
    {ballots.map((b, i) => (
      <li key={i} className="flex min-w-0 items-center gap-2 rounded-xl bg-gray-50 px-2.5 py-2">
        <span className="w-5 shrink-0 text-right text-xs tabular-nums text-gray-400">{i + 1}</span>
        <div className="min-w-0">
          <MiniBallot ballot={{ _id: b.value_id, ballot_value: b.value || "?", ballot_type: b.type }} size={38} />
        </div>
        {b.drawn_at && <span className="shrink-0 text-[11px] tabular-nums text-gray-500">{time(b.drawn_at)}</span>}
      </li>
    ))}
  </ol>
);

const Claims = ({ claims, onView }) =>
  claims.length ? (
    <ul className="divide-y divide-gray-100">
      {claims.map((c) => (
        <li key={c._id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
          {c.figure?.image && (
            <img
              src={c.figure.image}
              alt={c.figure.title}
              title={c.figure.title}
              className="h-10 w-10 rounded-lg border border-gray-200 object-contain p-0.5"
            />
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold text-gray-900">{c.playerName}</p>
            <p className="text-xs text-gray-500">
              {time(c.created_at)} · con {plural(c.ballots_drawn, "balota", "balotas")}
              {c.figure?.title && ` · ${c.figure.title}`}
            </p>
          </div>
          <span
            className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${
              c.winner ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-600"
            }`}
          >
            {c.winner && <TrophyIcon className="h-3.5 w-3.5" />}
            {c.winner ? "Ganó" : "No completó"}
          </span>
          {c.cardboard_code && (
            <button
              type="button"
              onClick={() => onView(c.cardboard_code, c)}
              className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
            >
              Ver cartón
            </button>
          )}
        </li>
      ))}
    </ul>
  ) : (
    <Empty>Nadie cantó bingo en esta partida.</Empty>
  );

const Cards = ({ cards, claims, onView }) => {
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(CARDS_PAGE);
  const winners = useMemo(() => new Set(claims.filter((c) => c.winner).map((c) => c.cardboard_code)), [claims]);
  const q = query.trim().toLowerCase();
  const found = q ? cards.filter((c) => `${c.playerName} ${c.cardboard_code}`.toLowerCase().includes(q)) : cards;

  if (!cards.length) return <Empty>No hay cartones en esta partida.</Empty>;
  return (
    <>
      <label className="relative mb-4 block max-w-sm">
        <MagnifyingGlassIcon className="absolute left-3 top-2.5 h-5 w-5 text-gray-400" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar por jugador o código"
          aria-label="Buscar cartón"
          className="w-full rounded-xl border border-gray-300 py-2 pl-10 pr-3 focus:border-indigo-600 focus:ring-indigo-600"
        />
      </label>
      <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {found.slice(0, limit).map((c) => (
          <li key={c.cardboard_code}>
            <button
              type="button"
              onClick={() => onView(c.cardboard_code)}
              className="flex w-full items-center gap-2 rounded-xl border border-gray-200 px-3 py-2 text-left hover:border-gray-300 hover:bg-gray-50"
            >
              <span className="min-w-0 flex-1 truncate font-semibold text-gray-900">{c.playerName}</span>
              {winners.has(c.cardboard_code) && (
                <TrophyIcon className="h-4 w-4 shrink-0 text-amber-500" aria-label="Ganador" />
              )}
              <span className="shrink-0 font-mono text-sm text-gray-500">{c.cardboard_code}</span>
            </button>
          </li>
        ))}
      </ul>
      {!found.length && <Empty>Ningún cartón coincide con la búsqueda.</Empty>}
      {found.length > limit && (
        <button
          type="button"
          onClick={() => setLimit((l) => l + CARDS_PAGE)}
          className="mx-auto mt-4 block rounded-xl px-4 py-2 text-sm font-semibold text-indigo-600 hover:bg-indigo-50"
        >
          Mostrar más ({found.length - limit})
        </button>
      )}
    </>
  );
};

// /organizador/bingos/:bingoId/historial — partidas jugadas: balotas, cantos y cartones.
export const BingoHistory = () => {
  const { bingoId } = useParams();
  const [bingo, setBingo] = useState(null);
  const [rounds, setRounds] = useState(null);
  const [selected, setSelected] = useState(null);
  const [detail, setDetail] = useState(null);
  const [tab, setTab] = useState("ballots");
  const [card, setCard] = useState(null);
  const [cardOpen, setCardOpen] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      const [b, r] = await Promise.all([bingoServices.getBingoById(bingoId), bingoRoundService.list(bingoId)]);
      setBingo(b);
      setRounds(r);
      setSelected((prev) => prev || r[0]?._id || null);
    } catch {
      setError("No pudimos cargar el histórico.");
    }
  }, [bingoId]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!selected) return;
    let stale = false;
    setDetail(null);
    bingoRoundService
      .detail(bingoId, selected)
      .then((d) => !stale && setDetail(d))
      .catch(() => !stale && setError("No pudimos cargar la partida."));
    return () => {
      stale = true;
    };
  }, [bingoId, selected, rounds]);

  // Se marcan las casillas cuya balota salió, las haya marcado o no el jugador.
  // Desde un canto, solo las que habían salido en ese momento.
  const viewCard = async (code, claim) => {
    try {
      const data = await bingoRoundService.card(bingoId, selected, code);
      const ballots = claim ? detail.ballots.slice(0, claim.ballots_drawn) : detail.ballots;
      const drawn = new Set(ballots.map((b) => b.value_id));
      setCard({
        ...data,
        hint: claim
          ? "Casillas marcadas: las que habían salido cuando cantó bingo."
          : "Casillas marcadas: las que salieron en la partida.",
        figure: claim?.figure?.index_to_validate,
        cells: data.cells.map((c) => ({ ...c, isMarked: drawn.has(String(c._id)) })),
      });
      setCardOpen(true);
    } catch {
      setError("No encontramos ese cartón en esta partida.");
    }
  };

  const tabs = detail && [
    ["ballots", `Balotas (${detail.ballots.length})`],
    ["claims", `Cantos de bingo (${detail.claims.length})`],
    ["cards", `Cartones (${detail.cards.length})`],
  ];

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-gray-50">
      <div className="mx-auto max-w-6xl px-4 py-8">
        <div className="flex items-center gap-3">
          <Link
            to="/organizador"
            aria-label="Volver a Mis bingos"
            className="rounded-lg p-2 text-gray-600 hover:bg-gray-200"
          >
            <ArrowLeftIcon className="h-5 w-5" />
          </Link>
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-bold text-gray-900">Histórico{bingo ? ` de ${bingo.name}` : ""}</h1>
            <p className="text-sm text-gray-600">
              Una partida empieza con la primera balota y termina cuando reinicias el bingo.
            </p>
          </div>
        </div>

        {error && (
          <p role="alert" className="mt-6 rounded-lg bg-red-50 px-4 py-3 text-red-700">
            {error}{" "}
            <button type="button" onClick={load} className="font-semibold underline">
              Reintentar
            </button>
          </p>
        )}

        {rounds?.length === 0 && (
          <div className="mt-8 rounded-2xl border-2 border-dashed border-gray-200 bg-white px-6 py-12 text-center">
            <p className="font-semibold text-gray-900">Aún no hay partidas</p>
            <p className="mt-1 text-sm text-gray-600">Se guardará la primera cuando saques una balota.</p>
          </div>
        )}

        {rounds?.length > 0 && (
          <div className="mt-6 grid gap-5 lg:grid-cols-[17rem_minmax(0,1fr)]">
            <ul className="flex gap-2 overflow-x-auto p-1 lg:flex-col lg:overflow-visible">
              {rounds.map((r) => (
                <li key={r._id} className="shrink-0">
                  <button
                    type="button"
                    onClick={() => setSelected(r._id)}
                    aria-pressed={selected === r._id}
                    className={`w-60 rounded-2xl bg-white p-4 text-left transition lg:w-full ${
                      selected === r._id
                        ? "shadow-sm ring-2 ring-indigo-600"
                        : "ring-1 ring-gray-200 hover:ring-gray-300"
                    }`}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="font-bold text-gray-900">Partida {r.number}</span>
                      {r.open && (
                        <span className="rounded-full bg-green-100 px-2 py-0.5 text-[11px] font-semibold text-green-700">
                          En curso
                        </span>
                      )}
                    </span>
                    <span className="mt-0.5 block text-xs text-gray-500">{dateTime(r.started_at)}</span>
                    <span className="mt-2 block text-xs text-gray-600">
                      {plural(r.ballots_count, "balota", "balotas")} · {plural(r.claims_count, "canto", "cantos")}
                    </span>
                    {r.winners.length > 0 && (
                      <span className="mt-1.5 flex items-center gap-1 text-sm font-semibold text-gray-900">
                        <TrophyIcon className="h-4 w-4 shrink-0 text-amber-500" />
                        <span className="truncate">{r.winners.join(", ")}</span>
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>

            <section className="min-w-0 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
              {!detail ? (
                <Empty>{error ? "No disponible." : "Cargando…"}</Empty>
              ) : (
                <>
                  <div
                    role="tablist"
                    className="mb-5 inline-flex max-w-full overflow-x-auto rounded-xl bg-gray-100 p-1"
                  >
                    {tabs.map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        role="tab"
                        aria-selected={tab === id}
                        onClick={() => setTab(id)}
                        className={`whitespace-nowrap rounded-lg px-3.5 py-1.5 text-sm font-semibold transition ${
                          tab === id ? "bg-white text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-800"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  {tab === "ballots" && <Ballots ballots={detail.ballots} />}
                  {tab === "claims" && <Claims claims={detail.claims} onView={viewCard} />}
                  {tab === "cards" && (
                    <Cards key={detail._id} cards={detail.cards} claims={detail.claims} onView={viewCard} />
                  )}
                </>
              )}
            </section>
          </div>
        )}
      </div>

      <Dialog open={cardOpen} handler={() => setCardOpen(false)} size="sm" className="max-h-[92vh] overflow-y-auto p-5">
        {card ? (
          <>
            <div className="mb-4 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="truncate text-lg font-bold text-gray-900">{card.playerName}</h2>
                <p className="text-sm text-gray-500">{card.hint}</p>
              </div>
              <button
                type="button"
                onClick={() => setCardOpen(false)}
                aria-label="Cerrar"
                className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100"
              >
                <XMarkIcon className="h-5 w-5" />
              </button>
            </div>
            <BingoCardStatic
              bingoCard={card.cells}
              rows={Math.sqrt(card.cells.length)}
              bingoAppearance={bingo?.bingo_appearance}
              cardboardCode={card.cardboard_code}
              highlight={card.figure}
            />
          </>
        ) : (
          <span />
        )}
      </Dialog>
    </div>
  );
};
