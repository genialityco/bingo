# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

Real-time online bingo app (code comments, UI text and API messages are mostly in Spanish). Two independent npm projects with no shared root package:

- `backend/` — Express + Mongoose + Socket.IO API (Node, ES modules transpiled at runtime by `@babel/register`).
- `frontend/` — React 18 + Vite SPA (Tailwind + `@material-tailwind/react`, react-three-fiber for the 3D ballot machine, Firebase client SDK for auth/storage). `tailwind.config.js` is wrapped in `withMT`, which replaces the color palette: `slate`, `emerald`, `rose`, `zinc` and similar classes are not generated. Use `gray`, `green`, `red`, etc., or arbitrary hex values.

There are no tests in either project.

## Commands

Backend (run from `backend/`, Node ≥ 22 per `engines`; Mongoose 9 needs ≥ 20.19):
- `npm run dev` — dev server with `supervisor` auto-restart, `NODE_ENV=development` (loads `.env.development`).
- `npm start` / `npm run prod` — production start (`prod` sets `NODE_ENV=production`; uses POSIX env syntax).
- Default port 5000 (`PORT` env overrides).

Frontend (run from `frontend/`, Node 18 per `.nvmrc`):
- `npm run dev` — Vite dev server.
- `npm run build` — production build to `dist/` (Netlify uses `npm install --legacy-peer-deps`; peer-dep conflicts may require that flag locally too).
- `npm run lint` — ESLint with `--max-warnings 0`.

## Environment

- Backend loads `.env` and then `.env.${NODE_ENV}` (see `src/config/db.js`, `src/app.js`). The Mongo connection reads **`DB_URI`**. Production variables are listed in `app.yaml` and `backend/.env.production.example`.
- Firebase Admin (`src/config/firebase/admin.js`) is built from individual `FIREBASE_*` env vars (`FIREBASE_PRIVATE_KEY` must be set or startup throws).
- AI assistant: `GEMINI_API_KEY` (optional `GEMINI_MODEL`, default `gemini-4-hydrogen`; `GEMINI_FALLBACK_MODELS`, comma list tried in order when the model is overloaded before its first answer, default `gemini-3.8-flash,gemini-3.5-flash-lite`; `ASSISTANT_DAILY_LIMIT`, default 60 messages per organizer per day, in memory). Without the key `POST /assistant/chat` answers 503 and the rest works.
- MongoDB must be a replica set (e.g. Atlas): `db.js` opens a change stream on the `bingos` collection.
- Frontend env: see `frontend/.env.local.example` (`VITE_APP_URL_DEPLOYMENT` is the API base URL, `VITE_SOCKET_SERVER_URL`, `VITE_FIREBASE_*`).
- Firebase Auth must have the **Anonymous** (players), **Email/Password** and **Google** (organizers) providers enabled, and the frontend domain listed under Authorized domains (Google popup).

## Architecture

### Roles and auth
- **Player**: Firebase anonymous session with a display name (no signup). **Organizer**: email/password or Google account; also the host of their own bingos. An anonymous player who registers is linked (`linkWithCredential`/`linkWithPopup`), keeping the same uid and cardboards.
- The frontend axios instances (`services/index.js`) attach `Authorization: Bearer <Firebase ID token>`; the backend verifies it in `src/middleware/auth.js` (`optionalAuth`, `requireAuth`, `requireOrganizer`, `requireOwner(Model)`, `stripProtectedFields`).
- Ownership: `Bingo`, `BingoTemplate` and `BingoFigures` have `creator_id` (Firebase uid, string). Organizers only list/edit/host/delete their own. Templates are own + public catalog (`is_public: true`); figures without `creator_id` are the catalog. The API never accepts `creator_id`/`is_public`/codes from clients — the catalog and ownership migrations are managed with `backend/scripts/owner-tools.js` (`assign <email>`, `publish|unpublish <templateId>`, `catalog`); default templates/figures come from `backend/scripts/seed-catalog.js` (`--figures 3x3` seeds only those figures).
- Public endpoints: `GET /bingos/:id`, `GET /bingos/search?field=bingo_code` (only that field), `GET /figure`, and `POST /bingos/:id/addBingoValue` (public contribution form; validated and capped in the controller). Cardboards: players only modify their own; the bingo owner can read them; `POST /cardboard/claim` recovers a cardboard by its code. Room and cardboard codes are generated server-side (`utils/codes.js`).

### Backend: routes → controllers → services → models
- Each resource (`bingo`, `bingoTemplate`, `bingoFigure`, `bingoCardboard`) has a file in each of `routes/`, `controllers/`, `services/`, `models/`. Routers are mounted at root in `app.js` and define full paths themselves (`/bingos`, `/bingoTemplate`, `/figure`, `/cardboard`); permissions are declared per route.
- Controllers are class singletons that call services and reply with `utils/sendResponse.js` → `{ status, data, message }`. Frontend services read `response.data.data`.
- Model relations: `Bingo` → `BingoFigures` (current figure to win), `BingoCardboard` → `BingoTemplate` → `BingoFigure`. A bingo's `history_of_ballots` stores ballot `_id`s of entries in its embedded ballot/value list.

### Real-time flow (designed for many concurrent players)
- Socket.IO logic lives in `src/realtime/socket.js` (protocol documented at the top of that file). `utils/eventEmitter.js` is the process-wide bridge from Mongo/controllers to it.
- **Rooms per bingo** (`bingo:<id>`): clients emit `joinBingo` on every (re)connect and get the current `history_of_ballots` in the ack — no HTTP refetch. Never broadcast game events with `io.emit`; always `io.to(room)`.
- The change stream in `config/db.js` projects only `history_of_ballots`/`bingo_figure`/`updated_at`, invalidates `utils/bingoCache.js`, and emits `bingoState`; the realtime layer coalesces it (150ms) and sends `ballotsUpdate` to the room. Players apply it directly; they only refetch the bingo when `figureChanged` is true, when `updated_at` differs from their copy (`updated_at` is the config version: `bingo.service.updateBingo` sets it only when values, appearance, etc. change), or when an unknown ballot is drawn. Because every instance watches the change stream, ballot updates work across multiple backend instances without a Redis adapter (`sangBingo` and join announcements and `playersCount` are still per-instance).
- `bingo.service` reads (`getBingoById`, `findBingoByField('bingo_code')`, `getBingoState`) are cached, `.lean()` and shared — don't mutate returned objects.
- `POST /bingos/sangBingo` responds 202 immediately (429 if that cardboard is already being validated), validates that every index of `bingo_figure.index_to_validate` is `"Disabled"` or drawn (no figure → no winner), and emits the result to the room after a deliberate 10s delay. Both events carry `claimedAt` (server time on receipt, which decides who sang first) and `ballotsDrawn`; a winning result also carries `winnerRank` (1 = first, kept in memory per round in `bingoController`, reset when the history empties) and `firstWinner`. The host sorts claims by `claimedAt`, highlights the first winner, and never lets a later winner replace the first one's celebration (later winners are listed inside it). Helpers live in `frontend/src/components/Bingo/claimUtils.js`.
- A cardboard stores a *copy* of its values; `bingo.bingo_values` is the source of truth. Always pass cells through `syncCard` (`frontend/src/utils/cardValues.js`, mirrored in `backend/src/utils/cardValues.js`) before showing them. Value `_id`s must stay stable because cards and `history_of_ballots` reference them (`keepValueIds` preserves them on save).
- Changing the card size, free cells or the set of ballots makes dealt cards obsolete (`backend/src/utils/cardLayout.js`: `layoutKey`, stored per card as `layout_key`). `bingo.service.updateBingo` replaces them in bulk (`renewCards`) only when no ballot has been drawn: on save before the game, otherwise on restart. It also swaps a figure of the wrong size for the same catalog figure in the new size (or none). `cards_updated_at` travels in `ballotsUpdate`/`joinBingo`, and players whose copy differs refetch their card. `card_version` makes the API reject (409) marks saved for a replaced card.
- AI assistant (Gemini, `@google/genai`): `services/assistant.service.js` runs a function-calling loop over a *draft* of the bingo sent by the editor (`frontend/src/pages/customizeBingoView/assistantDraft.js`: images are never sent, values travel with a `ref` index) and returns only a patch; it never writes to the DB. The editor applies the patch as unsaved changes; a chosen figure is saved immediately, like in the Figuras step. Its tools mirror the editor rules (`buildBallots`, letter columns), so keep both in sync. UI: `AssistantPanel` in the editor and the "Descríbelo y la IA lo arma" option in "Nuevo bingo".
- History: `models/bingoRound.js` (`BingoRound`, `BingoClaim`, `BingoRoundCard`) and `services/bingoRound.service.js`. A round opens with the first ballot and closes when `updateBingo` receives `history_of_ballots: []`, which snapshots the cards *before* the reset. History writes go through `quietly` so they never interrupt a game. Owner-only endpoints under `/bingos/:id/rounds`.
- `announcePlayer` join messages are batched per room every 3s into one `userConnected`. `playersCount` (connected players: announced sockets deduplicated by uid, host excluded) goes out on the same 3s tick when someone enters or leaves, and is also in the `joinBingo` ack. There is no chat.
- Player cardboard marks are saved debounced (800ms) from `PlayerBingoPage`; the bingo claim uses client-side marks, not the DB copy.

### Frontend
- Brand: the app belongs to **Kinemo** (kinemo.co; it used to be "Magnetic") and follows that site: dark UI, orange accent, Unbounded headings (`font-display`), Poppins text, cut corners. Use the tokens in `tailwind.config.js` (`ink-*` surfaces, `brand`, `cream`, `mist`; `rounded-*` is almost square on purpose) and the `k-btn`/`k-cut`/`k-eyebrow`/`k-slash` classes in `index.css`. `theme.js` styles material-tailwind dialogs and menus. Logo and "Powered by" live in `components/Brand.jsx`, assets in `public/kinemo/`. Default card images are frontend paths stored by the backend (`backend/src/models/brandDefaults.js`), so don't rename those files; `utils/brandImages.js` swaps the old Magnetic defaults in existing bingos when rendering.
- Routes are declared in `src/App.jsx` (old URLs like `/bingo-game/...`, `/play-bingo/...`, `/customize-bingo?...`, `/list-bingos` redirect to the new ones). Pages live in `src/pages/<name>View/`:
  - `/` `HomePage` — "¿Primera vez?" practice banner plus two paths: "Jugar un bingo" (room code) and "Crear un bingo".
  - `/prueba` `demoView/DemoGame` — automatic practice game "Bingo Kinemo", fully client-side (no account, server or DB): traditional B-I-N-G-O card, auto draws, step hints, simulated players.
  - `/jugar` `joinView/JoinGame` (code + name → anonymous session) and `/jugar/:bingoCode` `playerBingoView` (`PlayerBingoPage`: current ball + figure, card, ¡Bingo! button that lights up when the marked and drawn cells complete the figure, drawn ballots, activity; sounds in `useGameSounds`). The page fits the viewport: `useFitWidth` (`components/useCardLayout.js`) sizes the card so it is always fully visible, and card text is sized in `cqw` so it scales with the card. Phones get a bottom bar (Balotas sheet + ¡Bingo!); `useFullscreen` hides the app header even where the Fullscreen API is missing (iPhone). A player without a cardboard in the room chooses a new one or recovers theirs by code; "Cambiar cartón" is only offered before the first ballot.
  - `/organizador/registro|ingresar` `authView/OrganizerAuth`; everything else under `/organizador` is wrapped in `components/RequireOrganizer`:
    - `/organizador` `organizerView/OrganizerDashboard` — "Mis bingos" + templates (mine / catalog), create bingo from blank or template.
    - `/organizador/bingos/:id/editar`, `/organizador/plantillas/:id/editar`, `/organizador/plantillas/nueva` — `customizeBingoView/CustomizeBingo` (prop `isTemplate`); editor state is global in `context/NewBingoContext.jsx` (`resetBingo()` for new templates).
    - `/organizador/bingos/:id/jugar` — `bingoControlPanelView`: presentation screen meant to be shared on a video call (no app header: see `NO_HEADER` in `components/Layout.jsx`; dark, fullscreen toggle). `StageAnimation` (translucent balls over the background image and behind the panels), `DrawStage` (animated draw, Space/Enter shortcut; sounds synthesized in `useDrawSounds`, with a mute button), `BallotBoard` (all ballots, drawn ones lit), `Claims` (`sangBingo` list plus a full-screen announcement). `Ball`, `ballUtils` (colors, text fitting, `CLAIM`) and `Claims` live in `components/Bingo/` and are shared with the player view. Claims are kept in `localStorage` under `bingoClaims:<bingoId>`. The background (also used by the player view) comes from `bingo_appearance.stage_background`/`stage_overlay` (configured in the editor’s Apariencia step; see `utils/stageBackground.js`).
    - `/organizador/bingos/:id/historial` — `historyView/BingoHistory`: rounds with their ballots, bingo claims and cards.
    - Game moments (host and player): `useGameMoment` (`enter` on arrival, `start` on the first ballot, `restart` when the history empties) drives `GameBanner` (full-screen sign, non-blocking) and `ElasticPulse` (spring entry and elastic bounce on the ballot machine, board, current ball and card), both in `components/Bingo/`. On the host, the first ballot's shuffle waits `START_LEAD_MS` in `DrawStage` so the sign doesn't cover the reveal; host sounds are synthesized (`useDrawSounds.start/restart`), players use `useGameSounds`.
    - Shared by host and player in `components/Bingo/`: `WinnerCelebration` (full-screen winner with the winning card, canvas `Confetti`) and `JoinQr` (room QR, generated locally with `qrcode.react`; shown on the host screen until the first ballot and full-screen on click). Claims are matched by cardboard code, not by name.
  - `/bingo/:bingoId/addValue` `bingoAddValueView` — **public** form where third parties (e.g. companies at an event) contribute a value to a bingo.
  - `/balotera` `lotteryMachineView` — 3D ballot machine demo (react-three-fiber, models under `public/models3d/`).
- Card look: `bingo_appearance` holds the images (banner/background/footer/marker, `free_cell_image`/`free_cell_text`, header row `header_image` strip / `header_images` per column / `header_show_letters` — kept outside `grid_style` so presets don't wipe them, card number badge `code_style`/`code_image`: design plus x/y in %, draggable in the editor preview; absent = old dark label on the footer) plus `grid_style` (fonts, number colors/effects, cells, B-I-N-G-O header row; schema in `backend/src/models/gridStyle.js`). `utils/cardTheme.js` holds the presets (Kinemo, used by new classic bingos, Clásico, Grunge, Neón, Callejero, Retro) and resolves missing fields to "Clásico", so older bingos look the same. `PlayerBingoCard` is the only card renderer (the host's `components/BingoCard.jsx` wraps it).
- API access goes through `src/services/*`; service functions take `showLoading`/`hideLoading` callbacks from `LoadingContext`.
- `AuthContext` exposes `user`, `userName`, `isOrganizer`, `playAs(name)`, `registerOrganizer`, `loginOrganizer`, `continueWithGoogle`, `resetPassword`, `handleLogout`; Firebase errors are translated with `utils/authErrors.js`. Images are uploaded to Firebase Storage (`utils/validationImageExternalUrl.js`, `utils/imageUploadHelpers.js`).

## Deployment
- Frontend: Netlify (`netlify.toml`, base `frontend`, SPA redirect). `VITE_*` (including the backend URL) are set in the Netlify UI, not in `netlify.toml`.
- Backend: DigitalOcean App Platform (`app.yaml` spec, backend only, `source_dir: backend`, `npm start`, port 8080, one instance). The backend does not serve the frontend.
- Main development branch is `development`; `main` is the deploy branch.
