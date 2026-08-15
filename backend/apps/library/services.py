"""Import della libreria Spotify (con cache TTL 1h) e costruzione del profilo gusti."""

from datetime import timedelta

from django.utils import timezone

from apps.accounts.spotify import SpotifyAPIClient
from apps.discovery.models import DiscoveredItem

from .models import LibraryCache, TasteProfile

CACHE_TTL = timedelta(hours=1)
PAGE_LIMIT = 50
MAX_ITEMS = 500  # tetto di paginazione per saved tracks / followed artists

# Pesi delle sorgenti per il profilo gusti: top artisti per time_range + seguiti.
TOP_ARTIST_WEIGHTS = {
    LibraryCache.Kind.TOP_ARTISTS_SHORT: 3,
    LibraryCache.Kind.TOP_ARTISTS_MEDIUM: 2,
    LibraryCache.Kind.TOP_ARTISTS_LONG: 1,
}


# ---------------------------------------------------------------------------
# Normalizzazione payload: teniamo solo i campi che servono all'app
# ---------------------------------------------------------------------------
def _trim_track(item: dict) -> dict:
    track = item.get("track", item)  # /me/tracks wrappa in {track, added_at}
    images = track.get("album", {}).get("images") or []
    return {
        "id": track["id"],
        "name": track["name"],
        "artists": [{"id": a["id"], "name": a["name"]} for a in track.get("artists", [])],
        "album": {
            "id": track.get("album", {}).get("id"),
            "name": track.get("album", {}).get("name"),
            "image_url": images[0]["url"] if images else "",
        },
        "popularity": track.get("popularity", 0),
        "uri": track.get("uri", ""),
    }


def _trim_artist(artist: dict) -> dict:
    images = artist.get("images") or []
    return {
        "id": artist["id"],
        "name": artist["name"],
        "genres": artist.get("genres", []),
        "popularity": artist.get("popularity", 0),
        "image_url": images[0]["url"] if images else "",
    }


def _trim_playlist(playlist: dict) -> dict:
    return {
        "id": playlist["id"],
        "name": playlist["name"],
        "tracks_total": playlist.get("tracks", {}).get("total", 0),
    }


# ---------------------------------------------------------------------------
# Fetcher per kind: ognuno restituisce la lista rifinita
# ---------------------------------------------------------------------------
def _fetch_saved_tracks(client: SpotifyAPIClient) -> list:
    items, url = [], f"/me/tracks?limit={PAGE_LIMIT}"
    while url and len(items) < MAX_ITEMS:
        page = client.get(url)
        items.extend(_trim_track(i) for i in page.get("items", []))
        url = page.get("next")
    return items[:MAX_ITEMS]


def _fetch_followed_artists(client: SpotifyAPIClient) -> list:
    items, after = [], None
    while len(items) < MAX_ITEMS:
        url = f"/me/following?type=artist&limit={PAGE_LIMIT}"
        if after:
            url += f"&after={after}"
        page = client.get(url).get("artists", {})
        items.extend(_trim_artist(a) for a in page.get("items", []))
        after = (page.get("cursors") or {}).get("after")
        if not after or not page.get("next"):
            break
    return items[:MAX_ITEMS]


def _fetch_top_artists(time_range: str):
    def fetch(client: SpotifyAPIClient) -> list:
        page = client.get(f"/me/top/artists?time_range={time_range}&limit={PAGE_LIMIT}")
        return [_trim_artist(a) for a in page.get("items", [])]

    return fetch


def _fetch_top_tracks(time_range: str):
    def fetch(client: SpotifyAPIClient) -> list:
        page = client.get(f"/me/top/tracks?time_range={time_range}&limit={PAGE_LIMIT}")
        return [_trim_track(t) for t in page.get("items", [])]

    return fetch


def _fetch_playlists(client: SpotifyAPIClient) -> list:
    page = client.get(f"/me/playlists?limit={PAGE_LIMIT}")
    return [_trim_playlist(p) for p in page.get("items", [])]


FETCHERS = {
    LibraryCache.Kind.SAVED_TRACKS: _fetch_saved_tracks,
    LibraryCache.Kind.FOLLOWED_ARTISTS: _fetch_followed_artists,
    LibraryCache.Kind.TOP_ARTISTS_SHORT: _fetch_top_artists("short_term"),
    LibraryCache.Kind.TOP_ARTISTS_MEDIUM: _fetch_top_artists("medium_term"),
    LibraryCache.Kind.TOP_ARTISTS_LONG: _fetch_top_artists("long_term"),
    LibraryCache.Kind.TOP_TRACKS_SHORT: _fetch_top_tracks("short_term"),
    LibraryCache.Kind.TOP_TRACKS_MEDIUM: _fetch_top_tracks("medium_term"),
    LibraryCache.Kind.TOP_TRACKS_LONG: _fetch_top_tracks("long_term"),
    LibraryCache.Kind.PLAYLISTS: _fetch_playlists,
}


def _is_stale(cache: LibraryCache | None) -> bool:
    return cache is None or cache.fetched_at < timezone.now() - CACHE_TTL


def sync_library(user, force: bool = False) -> dict:
    """Aggiorna i kind assenti o scaduti; restituisce {kind: numero elementi}."""
    client = SpotifyAPIClient.for_user(user)
    existing = {c.kind: c for c in user.library_caches.all()}
    synced = {}
    for kind, fetcher in FETCHERS.items():
        if not force and not _is_stale(existing.get(kind)):
            continue
        payload = fetcher(client)
        LibraryCache.objects.update_or_create(user=user, kind=kind, defaults={"payload": payload})
        synced[kind] = len(payload)

    # Riconciliazione §4.3: un brano scoperto che è finito nei Liked Songs
    # passa automaticamente a "listened".
    if LibraryCache.Kind.SAVED_TRACKS in synced:
        saved_cache = user.library_caches.filter(kind=LibraryCache.Kind.SAVED_TRACKS).first()
        saved_ids = [t["id"] for t in (saved_cache.payload if saved_cache else [])]
        if saved_ids:
            DiscoveredItem.objects.filter(
                user=user,
                item_type=DiscoveredItem.ItemType.TRACK,
                status__in=[DiscoveredItem.Status.NEW, DiscoveredItem.Status.SAVED],
                spotify_id__in=saved_ids,
            ).update(status=DiscoveredItem.Status.LISTENED)
    return synced


def build_taste_profile(user) -> TasteProfile:
    """Pesi generi: top artisti (short=3, medium=2, long=1) + seguiti (1), normalizzati."""
    caches = {c.kind: c.payload for c in user.library_caches.all()}

    weights: dict[str, float] = {}
    for kind, weight in TOP_ARTIST_WEIGHTS.items():
        for artist in caches.get(kind, []):
            for genre in artist.get("genres", []):
                weights[genre] = weights.get(genre, 0) + weight
    for artist in caches.get(LibraryCache.Kind.FOLLOWED_ARTISTS, []):
        for genre in artist.get("genres", []):
            weights[genre] = weights.get(genre, 0) + 1

    total = sum(weights.values())
    top_genres = (
        [
            {"genre": genre, "weight": weight / total}
            for genre, weight in sorted(weights.items(), key=lambda kv: kv[1], reverse=True)
        ]
        if total
        else []
    )

    popularities = [
        track.get("popularity", 0)
        for kind in (
            LibraryCache.Kind.TOP_TRACKS_SHORT,
            LibraryCache.Kind.TOP_TRACKS_MEDIUM,
            LibraryCache.Kind.TOP_TRACKS_LONG,
        )
        for track in caches.get(kind, [])
    ]
    avg_popularity = sum(popularities) / len(popularities) if popularities else 0

    snapshot = [
        {"id": a["id"], "name": a["name"], "image_url": a.get("image_url", "")}
        for a in caches.get(LibraryCache.Kind.TOP_ARTISTS_MEDIUM, [])[:20]
    ]

    profile, _ = TasteProfile.objects.update_or_create(
        user=user,
        defaults={
            "top_genres": top_genres,
            "top_artists_snapshot": snapshot,
            "avg_popularity": avg_popularity,
        },
    )
    return profile
