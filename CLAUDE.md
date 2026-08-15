# CLAUDE.md

Guida per Claude Code (claude.ai/code) su questo repository.

## Panoramica

Music Discovery — scoperta musicale randomizzata sulla libreria Spotify dell'utente.
Due pacchetti separati (no monorepo tooling):

- **`frontend/`** — React 19 + Vite + TypeScript + TailwindCSS v4
- **`backend/`** — Django 5+ + DRF + PostgreSQL 16

`docker-compose.yml` alla radice orchestra db/backend/frontend; `.env` condiviso alla radice.

## Comandi

### Frontend (`frontend/`)
```bash
npm run dev            # Dev server :5173 (proxy /api → localhost:8000)
npm run build          # tsc --noEmit && vite build
npm run lint           # ESLint
npm run format         # Prettier write
npm run format:check   # Prettier check
npm run test           # Vitest (jsdom)
```

### Backend (via Docker)
```bash
docker compose run --rm backend pytest              # test suite
docker compose run --rm backend ruff check .        # lint
docker compose run --rm backend black .             # format
docker compose run --rm backend python manage.py migrate
```

In locale senza Docker (serve Postgres raggiungibile o `DATABASE_URL=sqlite:///db.sqlite3`):
```bash
cd backend && python manage.py runserver            # :8000
DATABASE_URL=sqlite:///db.sqlite3 .venv/bin/python -m pytest
```

### Stack completo
```bash
docker compose up --build   # Postgres + backend + frontend su http://localhost
```

## Architettura

### Autenticazione: due livelli di token

1. **Spotify OAuth (Authorization Code + PKCE)**, interamente lato backend:
   `GET /api/auth/spotify/login` genera `state` + `code_verifier` (cookie firmati httpOnly,
   10 min) e redirige a Spotify; `GET /api/auth/spotify/callback` verifica lo state, scambia
   il code (**senza client_secret**: PKCE), legge `/v1/me`, fa upsert di `User` + `SpotifyToken`
   (cifrati at-rest, chiave Fernet derivata da `JWT_SECRET`) e redirige al frontend con i JWT
   dell'app **nel fragment** (`/auth/callback#access=…&refresh=…` — mai in log o Referer).
2. **JWT dell'app** (simplejwt, access 30 min / refresh 7 gg) per frontend→backend.
   `frontend/src/api/client.ts` è l'unico wrapper fetch: allega il Bearer, su 401 fa
   refresh una volta e riprova; al secondo 401 butta i token e torna a `/login`.

### Vincolo endpoint Spotify (app create dopo il 27/11/2024)

Non disponibili (403): Related Artists, Recommendations, Audio Features, Audio Analysis,
playlist editoriali; `preview_url` nullo. Di conseguenza:

- **Profilo gusti** = pesi sui generi (top artisti short=3/medium=2/long=1 + seguiti=1,
  normalizzati) + popolarità media. Niente `audio_feature_averages`.
- **Motore di discovery** (`apps/discovery/engine.py`) usa SOLO `GET /search`
  (`genre:`/`year:`) + `GET /artists/{id}/top-tracks`. Budget ≤ 20 chiamate/generazione.
- **Preview** = Spotify Embed iframe (`open.spotify.com/embed/{type}/{id}`), non preview_url.

`apps/accounts/spotify.py` è l'unico modulo che parla con Spotify: client con refresh
trasparente su 401 e backoff su 429 (`Retry-After`, max 3 → `SpotifyRateLimited` → 503).
Direzione dipendenze: library/discovery → accounts.

### Cache libreria

`LibraryCache` (una riga per kind per utente, TTL 1h nel service layer): saved_tracks,
followed_artists, top artists/tracks × 3 time range, playlists. Payload rifiniti ai soli
campi usati. Dopo il refresh dei saved_tracks, gli item scoperti finiti nei Liked Songs
passano automaticamente a `listened` (riconciliazione §4.3).

### Routing `/api`

Dev: proxy Vite → `localhost:8000`. Prod locale: nginx (`frontend/nginx.conf.template`,
`BACKEND_UPSTREAM`). DigitalOcean: ingress rules in `.do/app.yaml`. Il frontend usa sempre
path relativi `/api` (nessuna `VITE_API_URL`).

## Code style

- **Prettier**: 100 char, single quotes, semicolons, trailing commas es5.
- **Ruff + Black**: line-length 100.
- **Lingue**: codice/identificatori in inglese, UI in italiano, commenti e commit in italiano.
- Componenti come function expression (`const X = () => …`), hook custom per la logica di
  dominio (`useSpotifyAuth`, `useTasteProfile`, `useDiscoveryEngine`, `useSavedList`).

## Variabili d'ambiente

In `.env` alla radice (vedi `.env.example`):
- `SPOTIFY_CLIENT_ID` / `SPOTIFY_CLIENT_SECRET` — app Spotify Developer (il secret è
  richiesto da REQUIREMENTS ma il flusso PKCE non lo usa)
- `SPOTIFY_REDIRECT_URI` — deve essere registrato nel pannello Spotify
- `JWT_SECRET` — min 32 caratteri; anche SECRET_KEY Django e chiave di cifratura token
  (ruotarlo invalida i token Spotify salvati → gli utenti rifanno il login)
- `DATABASE_URL`, `FRONTEND_URL`

## Deploy

DigitalOcean App Platform (`.do/app.yaml`): servizio `backend` (Dockerfile, health
`/api/health`, migrazioni all'avvio via `docker-entrypoint.sh`), `static_sites.frontend`
(build Vite → `dist`, catchall `index.html`), database PGSQL gestito, ingress `/api` →
backend, `/` → frontend. Dopo il primo deploy registrare
`https://<app>/api/auth/spotify/callback` nel pannello Spotify.
