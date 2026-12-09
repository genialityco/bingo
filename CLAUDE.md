# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

Real-time online bingo app (code comments, UI text and API messages are mostly in Spanish). Two independent npm projects with no shared root package:

- `backend/` — Express + Mongoose + Socket.IO API (Node, ES modules transpiled at runtime by `@babel/register`).
- `frontend/` — React 18 + Vite SPA (Tailwind + `@material-tailwind/react`, react-three-fiber for the 3D ballot machine, Firebase client SDK for auth/storage).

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

- Backend loads `.env` and then `.env.${NODE_ENV}` (see `src/config/db.js`, `src/app.js`). The Mongo connection reads **`DB_URI`**, even though `.env.production.example` and `app.yaml` mention `MONGODB_URI`.
- Firebase Admin (`src/config/firebase/admin.js`) is built from individual `FIREBASE_*` env vars (`FIREBASE_PRIVATE_KEY` must be set or startup throws).
- MongoDB must be a replica set (e.g. Atlas): `db.js` opens a change stream on the `bingos` collection.
- Frontend env: see `frontend/.env.local.example` (`VITE_APP_URL_DEPLOYMENT`, `VITE_SOCKET_SERVER_URL`, `VITE_FIREBASE_*`). Note `services/index.js` checks `import.meta.env.NODE_ENV`, which Vite never defines, so the API base URL is always `VITE_APP_URL_DEPLOYMENT`.

## Architecture

### Backend: routes → controllers → services → models
- Each resource (`bingo`, `bingoTemplate`, `bingoFigure`, `bingoCardboard`, `firebase`) has a file in each of `routes/`, `controllers/`, `services/`, `models/`. Routers are mounted at root in `app.js` and define full paths themselves (`/bingos`, `/bingoTemplate`, `/figure`, `/cardboard`, `/firebaseusers`).
- Controllers are class singletons that call services and reply with `utils/sendResponse.js` → `{ status, data, message }`. Frontend services read `response.data.data`.
- Model relations: `Bingo` → `BingoFigures` (current figure to win), `BingoCardboard` → `BingoTemplate` → `BingoFigure`. A bingo's `history_of_ballots` stores ballot `_id`s of entries in its embedded ballot/value list.

### Real-time flow (designed for many concurrent players)
- Socket.IO logic lives in `src/realtime/socket.js` (protocol documented at the top of that file). `utils/eventEmitter.js` is the process-wide bridge from Mongo/controllers to it.
- **Rooms per bingo** (`bingo:<id>`): clients emit `joinBingo` on every (re)connect and get the current `history_of_ballots` in the ack — no HTTP refetch. Never broadcast game events with `io.emit`; always `io.to(room)`.
- The change stream in `config/db.js` projects only `history_of_ballots`/`bingo_figure`, invalidates `utils/bingoCache.js`, and emits `bingoState`; the realtime layer coalesces it (150ms) and sends `ballotsUpdate` to the room. Players apply it directly; they only refetch the bingo when `figureChanged` is true. Because every instance watches the change stream, ballot updates work across multiple backend instances without a Redis adapter (`sangBingo` and join announcements are still per-instance).
- `bingo.service` reads (`getBingoById`, `findBingoByField('bingo_code')`, `getBingoState`) are cached, `.lean()` and shared — don't mutate returned objects.
- `POST /bingos/sangBingo` responds 202 immediately (429 if that cardboard is already being validated), validates that every index of `bingo_figure.index_to_validate` is `"Disabled"` or drawn (no figure → no winner), and emits the result to the room after a deliberate 10s delay.
- `announcePlayer` join messages are batched per room every 3s into one `userConnected`. The frontend emits `chat message`, which the backend does not relay (chat is not functional).
- Player cardboard marks are saved debounced (800ms) from `PlayerBingoPage`; the bingo claim uses client-side marks, not the DB copy.

### Frontend
- Routes are declared in `src/routes/routesConfig.js`; each page lives in `src/pages/<name>View/` with its own `components/`:
  - `customizeBingoView` — admin creates/edits a bingo (dimensions, figures, appearance, cardboard assignment); shared state in `context/NewBingoContext.jsx`.
  - `bingoControlPanelView` (`/play-bingo/:bingoId`) — host draws ballots, watches `sangBingo` claims.
  - `bingoAddValueView` (`/bingo/:bingoId/addValue`) — near-copy of the control panel's components (only `BingoRequestTable` and `SelectFigure` differ); changes to shared UI often need to be made in both.
  - `playerBingoView` (`/bingo-game/:bingoCode/:bingoId`) — player card, ballot history, socket listeners.
  - `lotteryMachineView` / `lottoMachineView` — 3D ballot machine (react-three-fiber, models under `public/models3d/`).
- API access goes through `src/services/*` (axios instances from `services/index.js`); service functions take `showLoading`/`hideLoading` callbacks from `LoadingContext`.
- Auth: `AuthContext` uses Firebase Auth; users without an account/name get `DialogForName`. Images are uploaded to Firebase Storage (`utils/validationImageExternalUrl.js`, `utils/imageUploadHelpers.js`).

## Deployment
- Frontend: Netlify (`netlify.toml`, base `frontend`, SPA redirect); production env points to the DigitalOcean backend.
- Backend: DigitalOcean App Platform (`app.yaml`, `source_dir: backend`, `npm run prod`).
- Main development branch is `development`; `main` is the deploy branch.
