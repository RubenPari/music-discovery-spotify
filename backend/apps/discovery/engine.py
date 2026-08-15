"""Motore di discovery: suggerimenti via Search API + artist top-tracks.

Vincolo (app Spotify post 27/11/2024): niente endpoint deprecati — qui si usano
SOLO GET /search e GET /artists/{id}/top-tracks. Budget per generazione:
≤ 5 search + ≤ 15 top-tracks ≈ 20 chiamate.
"""

import random
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import quote

from apps.accounts.spotify import SpotifyAPIClient
from apps.library.models import LibraryCache, TasteProfile
from apps.library.services import build_taste_profile, sync_library

from .models import DiscoveredItem

MAX_SEED_GENRES = 5
MAX_CANDIDATE_ARTISTS = 15
SEARCH_LIMIT = 50
SCORE_JITTER = 0.15
MAX_WORKERS = 5

DEFAULT_PARAMS = {
    "novelty_weight": 0.5,
    "genres_include": [],
    "genres_exclude": [],
    "decade": None,
    "popularity_min": 0,
    "popularity_max": 100,
    "limit": 20,
    "seed": None,
}


def _weighted_sample(rng: random.Random, items: list, weights: list[float], k: int) -> list:
    """Campionamento pesato senza rimpiazzo (chiavi di Efraimidis-Spirakis)."""
    pairs = zip(items, weights, strict=True)
    keyed = sorted(
        ((rng.random() ** (1.0 / max(w, 1e-9)), item) for item, w in pairs),
        key=lambda pair: pair[0],
        reverse=True,
    )
    return [item for _, item in keyed[:k]]


def _decade_year_filter(decade: str | None) -> str:
    if not decade:
        return ""
    start = int(decade.rstrip("s"))
    return f" year:{start}-{start + 9}"


def generate_discoveries(user, params: dict) -> list[dict]:
    params = {**DEFAULT_PARAMS, **params}
    params["limit"] = min(int(params["limit"]), 50)
    rng = random.Random(params["seed"])  # seed=None → sorgente di sistema

    sync_library(user)  # rispetta il TTL: rifetch solo dei kind scaduti
    profile = TasteProfile.objects.filter(user=user).first()
    if profile is None:
        profile = build_taste_profile(user)
    if not profile.top_genres:
        return []

    caches = {c.kind: c.payload for c in user.library_caches.all()}
    profile_weights = {g["genre"]: g["weight"] for g in profile.top_genres}

    # --- 2. Seed genres: filtro include/exclude + pick pesato ----------------
    genres = set(profile_weights)
    if params["genres_include"]:
        genres &= set(params["genres_include"])
    genres -= set(params["genres_exclude"])
    if not genres:
        return []
    seed_genres = _weighted_sample(
        rng, sorted(genres), [profile_weights[g] for g in sorted(genres)], MAX_SEED_GENRES
    )

    # Nomi degli artisti del profilo che portano un genere (per la motivazione).
    genre_carriers: dict[str, list[str]] = {}
    for kind in (
        LibraryCache.Kind.TOP_ARTISTS_SHORT,
        LibraryCache.Kind.TOP_ARTISTS_MEDIUM,
        LibraryCache.Kind.TOP_ARTISTS_LONG,
    ):
        for artist in caches.get(kind, []):
            for genre in artist.get("genres", []):
                genre_carriers.setdefault(genre, [])
                if artist["name"] not in genre_carriers[genre]:
                    genre_carriers[genre].append(artist["name"])

    # --- 3. Artisti candidati via Search API (parallele) --------------------
    client = SpotifyAPIClient.for_user(user)
    known_artist_ids = {
        a["id"]
        for kind in (
            LibraryCache.Kind.FOLLOWED_ARTISTS,
            LibraryCache.Kind.TOP_ARTISTS_SHORT,
            LibraryCache.Kind.TOP_ARTISTS_MEDIUM,
            LibraryCache.Kind.TOP_ARTISTS_LONG,
        )
        for a in caches.get(kind, [])
    }
    year_filter = _decade_year_filter(params["decade"])

    def fetch_genre_artists(genre: str) -> list[dict]:
        query = f'genre:"{genre}"{year_filter}'
        page = client.get(f'/search?q={quote(query, safe="")}&type=artist&limit={SEARCH_LIMIT}')
        found = []
        for artist in page.get("artists", {}).get("items", []):
            if artist["id"] in known_artist_ids:
                continue
            popularity = artist.get("popularity", 0)
            if not (params["popularity_min"] <= popularity <= params["popularity_max"]):
                continue
            found.append({**artist, "_seed_genre": genre})
        return found

    candidates: dict[str, dict] = {}
    with ThreadPoolExecutor(max_workers=min(len(seed_genres), MAX_WORKERS)) as executor:
        for genre_artists in executor.map(fetch_genre_artists, seed_genres):
            for artist in genre_artists:
                candidates.setdefault(artist["id"], artist)

    if not candidates:
        return []

    # --- 4. Campione di artisti + loro top tracks (parallele) ----------------
    def genre_overlap(artist: dict) -> float:
        return sum(profile_weights.get(g, 0) for g in artist.get("genres", []))

    sampled_artists = _weighted_sample(
        rng,
        list(candidates.values()),
        [genre_overlap(a) + 1e-6 for a in candidates.values()],
        MAX_CANDIDATE_ARTISTS,
    )

    known_track_ids = {
        t["id"]
        for kind in (
            LibraryCache.Kind.SAVED_TRACKS,
            LibraryCache.Kind.TOP_TRACKS_SHORT,
            LibraryCache.Kind.TOP_TRACKS_MEDIUM,
            LibraryCache.Kind.TOP_TRACKS_LONG,
        )
        for t in caches.get(kind, [])
    }
    already_discovered = set(
        DiscoveredItem.objects.filter(user=user).values_list("spotify_id", "item_type")
    )

    def fetch_artist_tracks(artist: dict) -> list[dict]:
        top = client.get(f"/artists/{artist['id']}/top-tracks")
        found = []
        for track in top.get("tracks", []):
            if track["id"] in known_track_ids:
                continue
            if (track["id"], "track") in already_discovered:
                continue
            found.append({**track, "_artist": artist})
        return found

    track_candidates: list[dict] = []
    with ThreadPoolExecutor(max_workers=min(len(sampled_artists), MAX_WORKERS)) as executor:
        for tracks in executor.map(fetch_artist_tracks, sampled_artists):
            track_candidates.extend(tracks)

    artist_candidates = [
        a for a in sampled_artists if (a["id"], "artist") not in already_discovered
    ]

    # --- 5. Scoring -----------------------------------------------------------
    max_overlap = max((genre_overlap(a) for a in sampled_artists), default=0) or 1.0
    novelty_weight = float(params["novelty_weight"])

    def score(affinity: float, popularity: int) -> float:
        novelty = 1 - popularity / 100
        return (
            (1 - novelty_weight) * affinity
            + novelty_weight * novelty
            + rng.uniform(0, SCORE_JITTER)
        )

    def reason_for(artist: dict) -> str:
        genre = artist["_seed_genre"]
        carriers = genre_carriers.get(genre, [])[:2]
        if carriers:
            return f"Perché ascolti {' e '.join(carriers)} (genere: {genre})"
        return f"Genere affine ai tuoi ascolti: {genre}"

    scored_tracks = [
        (score(genre_overlap(t["_artist"]) / max_overlap, t.get("popularity", 0)), t)
        for t in track_candidates
    ]
    scored_artists = [
        (score(genre_overlap(a) / max_overlap, a.get("popularity", 0)), a)
        for a in artist_candidates
    ]

    # --- 6. Campione finale: ~3 brani : 1 artista -----------------------------
    limit = params["limit"]
    track_quota = min(len(scored_tracks), round(limit * 0.75))
    artist_quota = min(len(scored_artists), limit - track_quota)
    # Se un pool è scarso, l'altro compensa.
    track_quota = min(len(scored_tracks), limit - artist_quota)

    chosen_tracks = _weighted_sample(rng, scored_tracks, [s for s, _ in scored_tracks], track_quota)
    chosen_artists = _weighted_sample(
        rng, scored_artists, [s for s, _ in scored_artists], artist_quota
    )

    items = [_serialize_track(t, reason_for(t["_artist"])) for _, t in chosen_tracks] + [
        _serialize_artist(a, reason_for(a)) for _, a in chosen_artists
    ]
    rng.shuffle(items)
    return items


def _serialize_track(track: dict, reason: str) -> dict:
    images = track.get("album", {}).get("images") or []
    return {
        "spotify_id": track["id"],
        "item_type": "track",
        "name": track["name"],
        "artist_name": ", ".join(a["name"] for a in track.get("artists", [])),
        "image_url": images[0]["url"] if images else "",
        "spotify_url": track.get("external_urls", {}).get("spotify", ""),
        "uri": track.get("uri", ""),
        "reason": reason,
    }


def _serialize_artist(artist: dict, reason: str) -> dict:
    images = artist.get("images") or []
    return {
        "spotify_id": artist["id"],
        "item_type": "artist",
        "name": artist["name"],
        "artist_name": "",
        "image_url": images[0]["url"] if images else "",
        "spotify_url": artist.get("external_urls", {}).get("spotify", ""),
        "uri": artist.get("uri", ""),
        "reason": reason,
    }
