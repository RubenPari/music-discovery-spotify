"""Test del motore di discovery: esclusioni, filtri, determinismo, budget chiamate."""

import pytest
import responses

from apps.accounts.models import SpotifyToken, User
from apps.discovery.engine import generate_discoveries
from apps.discovery.models import DiscoveredItem
from apps.library.models import LibraryCache
from apps.library.services import build_taste_profile

API = "https://api.spotify.com/v1"

NEW_ARTIST = {
    "id": "new-1",
    "name": "Nuovo Uno",
    "genres": ["rock"],
    "popularity": 30,
    "images": [{"url": "https://img/new1"}],
    "external_urls": {"spotify": "https://open.spotify.com/artist/new-1"},
    "uri": "spotify:artist:new-1",
}
NEW_TRACK = {
    "id": "new-track-1",
    "name": "Brano Nuovo",
    "artists": [{"id": "new-1", "name": "Nuovo Uno"}],
    "album": {"id": "al", "name": "Al", "images": [{"url": "https://img/t1"}]},
    "external_urls": {"spotify": "https://open.spotify.com/track/new-track-1"},
    "uri": "spotify:track:new-track-1",
    "popularity": 25,
}


def _user():
    user = User.objects.create_user(spotify_id="u1")
    token = SpotifyToken(user=user, expires_at="2030-01-01T00:00:00Z")
    token.access_token = "access"
    token.refresh_token = "refresh"
    token.save()
    return user


def _prime_caches(user, top_genres=("rock",)):
    """Cache fresche: sync_library dentro l'engine non farà HTTP."""

    def cache(kind, payload):
        LibraryCache.objects.create(user=user, kind=kind, payload=payload)

    top_artists = [
        {
            "id": f"known-{i}",
            "name": f"Noto {genre}",
            "genres": [genre],
            "popularity": 70,
            "image_url": "",
        }
        for i, genre in enumerate(top_genres)
    ]
    cache("top_artists_medium", top_artists)
    cache("followed_artists", [{"id": "followed-1", "name": "Seguito", "genres": ["rock"]}])
    cache("saved_tracks", [{"id": "known-track-1"}])
    for kind in (
        "top_artists_short",
        "top_artists_long",
        "top_tracks_short",
        "top_tracks_long",
        "playlists",
    ):
        cache(kind, [])
    cache("top_tracks_medium", [{"id": "known-track-1", "popularity": 50}])
    build_taste_profile(user)


def _mock_spotify(rsps, search_artists, top_tracks):
    rsps.get(f"{API}/search", json={"artists": {"items": search_artists}})
    for artist in search_artists:
        rsps.get(f'{API}/artists/{artist["id"]}/top-tracks', json={"tracks": top_tracks})


@pytest.mark.django_db
class TestGenerateDiscoveries:
    def test_excludes_known_artists_and_tracks(self):
        user = _user()
        _prime_caches(user)
        search_artists = [
            {**NEW_ARTIST, "id": "known-0"},  # già nei top → escluso
            {**NEW_ARTIST, "id": "followed-1"},  # già seguito → escluso
            NEW_ARTIST,
        ]
        tracks = [
            {**NEW_TRACK, "id": "known-track-1"},  # già in libreria → escluso
            NEW_TRACK,
        ]
        with responses.RequestsMock(assert_all_requests_are_fired=False) as rsps:
            _mock_spotify(rsps, search_artists, tracks)
            items = generate_discoveries(user, {"seed": 42})

        ids = {(i["spotify_id"], i["item_type"]) for i in items}
        assert ("new-track-1", "track") in ids
        assert ("new-1", "artist") in ids
        assert all(spotify_id.startswith("new-") for spotify_id, _ in ids)

    def test_respects_popularity_range(self):
        user = _user()
        _prime_caches(user)
        popular = {**NEW_ARTIST, "id": "new-pop", "popularity": 90}
        with responses.RequestsMock(assert_all_requests_are_fired=False) as rsps:
            _mock_spotify(rsps, [NEW_ARTIST, popular], [NEW_TRACK])
            items = generate_discoveries(user, {"seed": 42, "popularity_max": 40})
        assert all(i["spotify_id"] != "new-pop" for i in items)

    def test_genre_include_restricts_seed_genres(self):
        user = _user()
        _prime_caches(user, top_genres=("rock", "jazz"))
        with responses.RequestsMock(assert_all_requests_are_fired=False) as rsps:
            _mock_spotify(rsps, [NEW_ARTIST], [NEW_TRACK])
            generate_discoveries(user, {"seed": 42, "genres_include": ["jazz"]})
            search_urls = [c.request.url for c in rsps.calls if "/search" in c.request.url]
            assert search_urls
            assert all("genre%3A%22jazz%22" in url for url in search_urls)

    def test_genre_exclude_removes_genre(self):
        user = _user()
        _prime_caches(user, top_genres=("rock", "jazz"))
        with responses.RequestsMock(assert_all_requests_are_fired=False) as rsps:
            _mock_spotify(rsps, [NEW_ARTIST], [NEW_TRACK])
            generate_discoveries(user, {"seed": 42, "genres_exclude": ["rock"]})
            search_urls = [c.request.url for c in rsps.calls if "/search" in c.request.url]
            assert search_urls
            assert all("rock" not in url for url in search_urls)

    def test_decade_adds_year_filter_to_search(self):
        user = _user()
        _prime_caches(user)
        with responses.RequestsMock(assert_all_requests_are_fired=False) as rsps:
            _mock_spotify(rsps, [NEW_ARTIST], [NEW_TRACK])
            generate_discoveries(user, {"seed": 42, "decade": "1980s"})
            search_urls = [c.request.url for c in rsps.calls if "/search" in c.request.url]
            assert any("year%3A1980-1989" in url for url in search_urls)

    def test_deterministic_given_seed(self):
        user = _user()
        _prime_caches(user)
        artists = [{**NEW_ARTIST, "id": f"new-{i}"} for i in range(5)]
        tracks = [{**NEW_TRACK, "id": f"new-track-{i}"} for i in range(5)]
        with responses.RequestsMock(assert_all_requests_are_fired=False) as rsps:
            _mock_spotify(rsps, artists, tracks)
            first = generate_discoveries(user, {"seed": 42})
        with responses.RequestsMock(assert_all_requests_are_fired=False) as rsps:
            _mock_spotify(rsps, artists, tracks)
            second = generate_discoveries(user, {"seed": 42})
        assert [i["spotify_id"] for i in first] == [i["spotify_id"] for i in second]

    def test_empty_profile_returns_empty(self):
        user = _user()
        for kind, _ in LibraryCache.Kind.choices:
            LibraryCache.objects.create(user=user, kind=kind, payload=[])
        build_taste_profile(user)
        with responses.RequestsMock(assert_all_requests_are_fired=False):
            items = generate_discoveries(user, {"seed": 42})
        assert items == []

    def test_already_discovered_items_stay_hidden(self):
        user = _user()
        _prime_caches(user)
        DiscoveredItem.objects.create(
            user=user,
            spotify_id="new-track-1",
            item_type="track",
            name="x",
            spotify_url="https://open.spotify.com/track/new-track-1",
            uri="spotify:track:new-track-1",
            reason="test",
            status="dismissed",
        )
        with responses.RequestsMock(assert_all_requests_are_fired=False) as rsps:
            _mock_spotify(rsps, [NEW_ARTIST], [NEW_TRACK])
            items = generate_discoveries(user, {"seed": 42})
        assert all(i["spotify_id"] != "new-track-1" for i in items)

    def test_reason_mentions_profile_artists(self):
        user = _user()
        _prime_caches(user)
        with responses.RequestsMock(assert_all_requests_are_fired=False) as rsps:
            _mock_spotify(rsps, [NEW_ARTIST], [NEW_TRACK])
            items = generate_discoveries(user, {"seed": 42})
        track = next(i for i in items if i["item_type"] == "track")
        assert "Noto rock" in track["reason"]
        assert "rock" in track["reason"]
