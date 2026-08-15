"""Test di sync libreria (TTL), aggregazione profilo gusti e riconciliazione."""

import pytest
import responses
from rest_framework.test import APIClient

from apps.accounts.models import SpotifyToken, User
from apps.library.models import LibraryCache
from apps.library.services import FETCHERS, build_taste_profile, sync_library

API = "https://api.spotify.com/v1"

TRACK_PAYLOAD = {
    "id": "track-1",
    "name": "Canzone Uno",
    "artists": [{"id": "a1", "name": "Artista Uno"}],
    "album": {"id": "al1", "name": "Album Uno", "images": [{"url": "https://img/1"}]},
    "popularity": 55,
    "uri": "spotify:track:track-1",
}
ARTIST_PAYLOAD = {
    "id": "a1",
    "name": "Artista Uno",
    "genres": ["rock", "indie"],
    "popularity": 60,
    "images": [{"url": "https://img/a1"}],
}


def _mock_all_endpoints():
    responses.get(f"{API}/me/tracks", json={"items": [{"track": TRACK_PAYLOAD}], "next": None})
    responses.get(
        f"{API}/me/following",
        json={"artists": {"items": [ARTIST_PAYLOAD], "cursors": {}, "next": None}},
    )
    for _ in range(3):  # short/medium/long term: stessa risposta mockata
        responses.get(f"{API}/me/top/artists", json={"items": [ARTIST_PAYLOAD], "next": None})
        responses.get(f"{API}/me/top/tracks", json={"items": [TRACK_PAYLOAD], "next": None})
    responses.get(
        f"{API}/me/playlists",
        json={"items": [{"id": "p1", "name": "Playlist Uno", "tracks": {"total": 12}}]},
    )


@pytest.fixture
def user(db):
    user = User.objects.create_user(spotify_id="u1")
    token = SpotifyToken(user=user, expires_at="2030-01-01T00:00:00Z")
    token.access_token = "access"
    token.refresh_token = "refresh"
    token.save()
    return user


@pytest.mark.django_db
class TestSyncLibrary:
    @responses.activate
    def test_populates_all_kinds_and_respects_ttl(self, user):
        _mock_all_endpoints()
        synced = sync_library(user, force=True)

        assert set(synced) == set(FETCHERS)
        assert user.library_caches.count() == len(FETCHERS)
        assert synced["saved_tracks"] == 1

        cache = user.library_caches.get(kind="saved_tracks")
        assert cache.payload[0]["id"] == "track-1"
        assert cache.payload[0]["album"]["image_url"] == "https://img/1"
        assert "added_at" not in cache.payload[0]  # payload rifinito

        calls_after_first_sync = len(responses.calls)
        assert sync_library(user) == {}  # dentro il TTL: nessuna chiamata HTTP
        assert len(responses.calls) == calls_after_first_sync

    @responses.activate
    def test_saved_tracks_pagination_follows_next(self, user):
        responses.get(
            f"{API}/me/tracks",
            json={
                "items": [{"track": TRACK_PAYLOAD}],
                "next": f"{API}/me/tracks?offset=50&limit=50",
            },
        )
        responses.get(
            f"{API}/me/tracks?offset=50&limit=50",
            json={"items": [{"track": {**TRACK_PAYLOAD, "id": "track-2"}}], "next": None},
        )
        # Mock minimale per gli altri kind
        responses.get(f"{API}/me/following", json={"artists": {"items": []}})
        for _ in range(3):
            responses.get(f"{API}/me/top/artists", json={"items": []})
            responses.get(f"{API}/me/top/tracks", json={"items": []})
        responses.get(f"{API}/me/playlists", json={"items": []})

        synced = sync_library(user, force=True)
        assert synced["saved_tracks"] == 2


@pytest.mark.django_db
class TestBuildTasteProfile:
    def test_genre_weights_and_avg_popularity(self, user):
        def cache(kind, payload):
            LibraryCache.objects.create(user=user, kind=kind, payload=payload)

        cache("top_artists_short", [{"id": "a1", "name": "A1", "genres": ["rock", "pop"]}])
        cache(
            "top_artists_medium",
            [{"id": "a2", "name": "A2", "genres": ["rock"], "image_url": "img"}],
        )
        cache("followed_artists", [{"id": "a3", "name": "A3", "genres": ["jazz"]}])
        cache("top_tracks_medium", [{"popularity": 40}, {"popularity": 60}])

        profile = build_taste_profile(user)

        genres = {g["genre"]: g["weight"] for g in profile.top_genres}
        # rock 3+2=5, pop 3, jazz 1 → totale 9
        assert genres["rock"] == pytest.approx(5 / 9)
        assert genres["pop"] == pytest.approx(3 / 9)
        assert genres["jazz"] == pytest.approx(1 / 9)
        assert sum(genres.values()) == pytest.approx(1)
        assert profile.avg_popularity == pytest.approx(50)
        assert profile.top_artists_snapshot == [{"id": "a2", "name": "A2", "image_url": "img"}]

    def test_empty_library_gives_empty_profile(self, user):
        profile = build_taste_profile(user)
        assert profile.top_genres == []
        assert profile.avg_popularity == 0


@pytest.mark.django_db
class TestReconciliation:
    @responses.activate
    def test_saved_tracks_mark_discovered_items_listened(self, user):
        from apps.discovery.models import DiscoveredItem

        def item(spotify_id, status):
            return DiscoveredItem.objects.create(
                user=user,
                spotify_id=spotify_id,
                item_type="track",
                name="x",
                spotify_url="https://open.spotify.com/track/x",
                uri=f"spotify:track:{spotify_id}",
                reason="test",
                status=status,
            )

        saved = item("track-1", "saved")
        new_item = item("track-2", "new")
        not_in_library = item("other", "saved")

        responses.get(
            f"{API}/me/tracks",
            json={
                "items": [
                    {"track": TRACK_PAYLOAD},
                    {"track": {**TRACK_PAYLOAD, "id": "track-2"}},
                ],
                "next": None,
            },
        )
        responses.get(
            f"{API}/me/following",
            json={"artists": {"items": [], "cursors": {}, "next": None}},
        )
        for _ in range(3):
            responses.get(f"{API}/me/top/artists", json={"items": []})
            responses.get(f"{API}/me/top/tracks", json={"items": []})
        responses.get(f"{API}/me/playlists", json={"items": []})

        sync_library(user, force=True)

        saved.refresh_from_db()
        new_item.refresh_from_db()
        not_in_library.refresh_from_db()
        assert saved.status == "listened"
        assert new_item.status == "listened"
        assert not_in_library.status == "saved"


@pytest.mark.django_db
class TestProfileView:
    @responses.activate
    def test_profile_endpoint_returns_shape(self, user):
        _mock_all_endpoints()
        api = APIClient()
        api.force_authenticate(user)

        response = api.get("/api/library/profile")

        assert response.status_code == 200
        data = response.json()
        assert data["top_genres"][0]["genre"] in ("rock", "indie")
        assert data["top_artists"][0]["name"] == "Artista Uno"
        assert data["avg_popularity"] == 55
        assert "updated_at" in data

    def test_profile_requires_auth(self, db):
        assert APIClient().get("/api/library/profile").status_code == 401
