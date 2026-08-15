# Music Discovery (Spotify)

App web full-stack che si collega al tuo account Spotify, analizza la tua libreria
(brani salvati, artisti seguiti, top artisti/brani) e genera suggerimenti di nuova musica
affine ai tuoi gusti. Salva le scoperte in una lista personale e crea playlist Spotify
direttamente dall'app.

## Stack

- **Frontend**: React 19 + Vite + TypeScript + TailwindCSS v4
- **Backend**: Django 5 + Django REST Framework
- **Database**: PostgreSQL 16
- **Auth**: Spotify OAuth 2.0 (Authorization Code + PKCE) + JWT emessi dal backend
- **Container**: Docker + docker-compose; deploy su DigitalOcean App Platform

## Setup

1. **Crea l'app Spotify** su [dashboard.spotify.com](https://developer.spotify.com/dashboard)
   e registra il redirect URI: `http://localhost/api/auth/spotify/callback`
2. **Configura l'ambiente**:
   ```bash
   cp .env.example .env
   # compila SPOTIFY_CLIENT_ID, SPOTIFY_CLIENT_SECRET e JWT_SECRET (min 32 caratteri)
   ```
3. **Avvia lo stack**:
   ```bash
   docker compose up --build
   ```
4. Apri http://localhost → «Accedi con Spotify».

## Sviluppo locale senza Docker

Backend (serve un Postgres raggiungibile, oppure SQLite via env):
```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
DATABASE_URL=sqlite:///db.sqlite3 python manage.py migrate
DATABASE_URL=sqlite:///db.sqlite3 python manage.py runserver   # :8000
```

Frontend:
```bash
cd frontend
npm install
npm run dev   # :5173, proxy /api → localhost:8000
```

## Test e qualità

```bash
# Backend
docker compose run --rm backend pytest
docker compose run --rm backend ruff check .
docker compose run --rm backend black --check .

# Frontend
cd frontend
npm run test
npm run lint
npm run format:check
npm run build
```

La suite backend include un test e2e (`apps/discovery/tests/test_flow_e2e.py`) che copre
login → sync libreria → generazione → salvataggio → creazione playlist con Spotify mockato.

## Deploy (DigitalOcean App Platform)

`.do/app.yaml` definisce backend (Dockerfile), frontend (static site) e database Postgres
gestito. Da fare una tantum nel pannello DO: impostare i secret `SPOTIFY_CLIENT_ID`,
`SPOTIFY_CLIENT_SECRET`, `JWT_SECRET` e, dopo il primo deploy, registrare
`https://<app-url>/api/auth/spotify/callback` nel pannello Spotify Developer.

## Note tecniche

- Le app Spotify create dopo il 27/11/2024 non hanno accesso a Related Artists,
  Recommendations e Audio Features: il motore usa la Search API + artist top-tracks, e il
  profilo gusti si basa su pesi dei generi + popolarità. Le anteprime usano lo Spotify
  Embed iframe.
- I token Spotify sono cifrati at-rest (Fernet, chiave derivata da `JWT_SECRET`) e non
  lasciano mai il backend.
- Dettagli architetturali completi in `CLAUDE.md`.
