# REQUIREMENTS.md — Music Discovery (Spotify)

Questo file guida un agente AI (es. Claude Code) nell'implementazione del progetto. Segue lo stesso spirito di `CLAUDE.md`/`REQUIREMENTS.md` usato in `film-randomized-complete`: un generatore/discovery randomizzato, applicato alla libreria musicale Spotify dell'utente invece che ai film.

## 1. Obiettivo del progetto

App web full-stack che si collega all'account Spotify dell'utente, analizza la sua libreria (brani salvati, artisti seguiti, playlist, cronologia di ascolto) e genera suggerimenti di nuova musica da scoprire — artisti, album e brani che l'utente probabilmente non conosce ma che sono affini ai suoi gusti. L'utente può salvare gli elementi scoperti in una lista personale e creare playlist Spotify direttamente dall'app.

## 2. Stack tecnologico

- **Frontend**: React 19 + Vite + TailwindCSS (TypeScript)
- **Backend**: Django + Django REST Framework (Python)
- **Database**: PostgreSQL 16
- **Autenticazione**: OAuth 2.0 con Spotify (Authorization Code Flow con PKCE), sessione gestita tramite JWT emessi dal backend
- **API esterna**: Spotify Web API (unica fonte dati; niente API musicali di terze parti)
- **Containerizzazione**: Docker + docker-compose (frontend, backend, Postgres come servizi separati)
- **Deploy**: da definire (Fly.io o Render consigliati per coerenza con altri progetti del portfolio); backend e frontend come servizi indipendenti

Struttura repo a due pacchetti separati (no monorepo tooling):
```
music-discovery-spotify/
├── frontend/          # React + Vite
├── backend/           # Django + DRF
├── docker-compose.yml
├── .env.example
└── README.md
```

## 3. Autenticazione e collegamento Spotify

- Login tramite Spotify OAuth (Authorization Code + PKCE): l'utente autorizza l'app ad accedere alla propria libreria.
- Scope Spotify minimi richiesti: `user-library-read`, `user-top-read`, `user-follow-read`, `playlist-read-private`, `playlist-modify-public`, `playlist-modify-private`.
- Il backend scambia il code con access/refresh token Spotify, li salva cifrati associati all'utente, e gestisce il refresh automatico.
- Il backend emette un proprio JWT (access + refresh) per autenticare le chiamate frontend→backend, disaccoppiato dai token Spotify.
- Nessuna registrazione/password separata: l'identità utente coincide con l'account Spotify collegato.

## 4. Funzionalità core

### 4.1 Analisi libreria
- Import e caching periodico di: brani salvati (`Liked Songs`), artisti seguiti, top artisti/brani (breve/medio/lungo termine), playlist dell'utente.
- Estrazione di generi e caratteristiche audio (tempo, energy, valence, danceability, ecc.) dai brani della libreria per costruire un "profilo gusti" dell'utente.

### 4.2 Motore di discovery
- Algoritmo di suggerimento basato su:
  - artisti/brani correlati (related artists via Spotify API) esclusi quelli già in libreria;
  - filtro per genere e affinità delle audio features rispetto al profilo utente;
  - componente di randomizzazione (in stile "randomized") per variare i risultati ad ogni generazione, con parametri utente (peso novità vs. affinità, generi da includere/escludere, decennio, popolarità min/max).
- Endpoint "genera scoperte": restituisce un batch di brani/artisti nuovi con motivazione del suggerimento (es. "perché segui X").

### 4.3 Lista "da scoprire" e playlist
- L'utente può salvare elementi suggeriti in una lista personale persistita nel DB (stato: da ascoltare / ascoltato / scartato).
- Creazione di una playlist Spotify direttamente dall'app a partire dalla lista salvata (scrittura via Spotify API).
- Sincronizzazione bidirezionale minima: rimozione di un elemento dalla lista se l'utente lo aggiunge già ai Liked Songs.

### 4.4 UI
- Dashboard con profilo gusti (generi principali, artisti top).
- Vista "scoperte" tipo card/swipe o griglia, con player preview (30s preview Spotify, se disponibile, o link diretto all'app Spotify).
- Vista lista salvata con azioni (crea playlist, rimuovi, segna come ascoltato).
- Filtri di generazione (generi, epoca, popolarità, novità).

## 5. Modello dati (indicativo)

Tabelle Postgres principali:
- `users` — id, spotify_id, display_name, email, avatar_url, created_at
- `spotify_tokens` — user_id (FK), access_token (cifrato), refresh_token (cifrato), expires_at
- `taste_profile` — user_id (FK), top_genres (JSON), audio_feature_averages (JSON), updated_at
- `discovered_items` — id, user_id (FK), spotify_track_id/artist_id, type (track/artist/album), reason, status (new/saved/dismissed/listened), created_at
- `generated_playlists` — id, user_id (FK), spotify_playlist_id, name, created_at

## 6. Requisiti non funzionali

- Rate limiting sulle chiamate Spotify (rispettare i limiti API, con backoff su 429).
- Caching lato backend dei dati libreria (TTL, es. 1h) per ridurre chiamate ripetute a Spotify.
- Gestione sicura dei token (cifratura at-rest, mai esposti al frontend).
- Test: unit test backend (pytest/Django test), test frontend (Vitest), almeno un test e2e sul flusso login→discovery→salvataggio.
- Lint/format: ESLint+Prettier frontend, Black+Ruff backend.
- Variabili d'ambiente in `.env` (`.env.example` da versionare): `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`, `SPOTIFY_REDIRECT_URI`, `JWT_SECRET`, `DATABASE_URL`, `FRONTEND_URL`.

## 7. Fuori scope (v1)

- App mobile nativa
- Supporto multi-account/famiglia
- Integrazione con altri servizi di streaming (Apple Music, YouTube Music)
- Raccomandazioni collaborative basate su altri utenti dell'app

## 8. Istruzioni per l'agente AI

- Segui convenzioni idiomatiche di Django REST Framework (serializers, viewsets, permissions) e React (hook custom per logica di dominio, es. `useDiscoveryEngine`, `useSpotifyAuth`).
- Non hardcodare credenziali Spotify: sempre da env var.
- Implementa in step incrementali: (1) auth Spotify end-to-end, (2) import libreria e profilo gusti, (3) motore di discovery base, (4) lista salvata, (5) creazione playlist, (6) rifinitura UI/filtri.
- Ad ogni step, verificare con test prima di passare al successivo.
- Aggiungere un `CLAUDE.md` di progetto (comandi dev, architettura, code style) una volta stabilizzata la struttura iniziale, sul modello di `film-randomized-complete/CLAUDE.md`.
