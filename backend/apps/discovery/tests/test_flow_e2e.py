"""E2E login → sync → generate → salva → crea playlist, con Spotify mockato.

Verifica il ciclo di richieste DRF completo: il JWT emesso al callback deve
funzionare su tutte le rotte protette e le chiamate outbound a Spotify devono
seguire la sequenza attesa.
"""

from urllib.parse import parse_qs, urlparse

import pytest
import responses
from django.test import Client

from apps.discovery.models import DiscoveredItem, GeneratedPlaylist

API = "https://api.spotify.com/v1"
ACCOUNTS = "https://accounts.spotify.com"

ARTIST = {
    "id": "new-1",
    "name": "Nuovo Uno",
    "genres": ["rock"],
    "popularity": 30,
    "images": [],
    "external_urls": {"spotify": "https://open.spotify.com/artist/new-1"},
    "uri": "spotify:artist:new-1",
}
TRACK = {
    "id": "new-track-1",
    "name": "Brano Nuovo",
    "artists": [{"id": "new-1", "name": "Nuovo Uno"}],
    "album": {"id": "al", "name": "Al", "images": []},
    "external_urls": {"spotify": "https://open.spotify.com/track/new-track-1"},
    "uri": "spotify:track:new-track-1",
    "popularity": 25,
}
TOP_ARTIST = {
    "id": "known-1",
    "name": "Noto Rock",
    "genres": ["rock"],
    "popularity": 70,
    "images": [],
}


@pytest.mark.django_db
def test_full_flow_login_to_playlist(settings):
    settings.SPOTIFY_CLIENT_ID = "test-client-id"
    settings.SPOTIFY_REDIRECT_URI = "http://localhost/api/auth/spotify/callback"
    settings.FRONTEND_URL = "http://localhost"

    client = Client()
    with responses.RequestsMock(assert_all_requests_are_fired=False) as rsps:
        # --- Mock di tutte le risposte Spotify attese ------------------------
        rsps.post(
            f"{ACCOUNTS}/api/token",
            json={"access_token": "BQ-acc", "refresh_token": "AQ-ref", "expires_in": 3600},
        )
        rsps.get(f"{API}/me", json={"id": "sp-user", "display_name": "Ruben", "images": []})
        rsps.get(f"{API}/me/tracks", json={"items": [], "next": None})
        rsps.get(
            f"{API}/me/following", json={"artists": {"items": [], "cursors": {}, "next": None}}
        )
        for _ in range(3):
            rsps.get(f"{API}/me/top/artists", json={"items": [TOP_ARTIST], "next": None})
            rsps.get(f"{API}/me/top/tracks", json={"items": [], "next": None})
        rsps.get(f"{API}/me/playlists", json={"items": [], "next": None})
        rsps.get(f"{API}/search", json={"artists": {"items": [ARTIST]}})
        rsps.get(f"{API}/artists/new-1/top-tracks", json={"tracks": [TRACK]})
        rsps.post(
            f"{API}/me/playlists",
            json={
                "id": "pl-1",
                "external_urls": {"spotify": "https://open.spotify.com/playlist/pl-1"},
            },
            status=201,
        )
        rsps.post(f"{API}/playlists/pl-1/items", json={"snapshot_id": "snap"}, status=201)

        # --- 1-2. Login Spotify (PKCE) ---------------------------------------
        login = client.get("/api/auth/spotify/login")
        state = parse_qs(urlparse(login.url).query)["state"][0]
        callback = client.get(f"/api/auth/spotify/callback?state={state}&code=auth-code")
        assert callback.status_code == 302
        fragment = parse_qs(urlparse(callback.url).fragment)
        access = fragment["access"][0]

        # Il JWT dell'app autentica tutte le chiamate successive.
        client.defaults["HTTP_AUTHORIZATION"] = f"Bearer {access}"

        me = client.get("/api/auth/me")
        assert me.status_code == 200
        assert me.json()["spotify_id"] == "sp-user"

        # --- 3. Sync libreria -------------------------------------------------
        sync = client.post("/api/library/sync")
        assert sync.status_code == 200
        assert sync.json()["synced"]["top_artists_medium"] == 1

        # --- 4. Generazione scoperte ------------------------------------------
        generate = client.post(
            "/api/discovery/generate", {"seed": 42}, content_type="application/json"
        )
        assert generate.status_code == 200
        items = generate.json()["items"]
        track_item = next(i for i in items if i["item_type"] == "track")
        assert track_item["spotify_id"] == "new-track-1"

        # --- 5. Salvataggio ----------------------------------------------------
        save = client.post("/api/discovery/items", track_item, content_type="application/json")
        assert save.status_code == 201
        assert DiscoveredItem.objects.get(spotify_id="new-track-1").status == "saved"

        # --- 6. Creazione playlist ---------------------------------------------
        create = client.post(
            "/api/discovery/playlists",
            {"name": "Scoperte di test", "public": False},
            content_type="application/json",
        )
        assert create.status_code == 201
        assert create.json()["tracks_added"] == 1

        playlist = GeneratedPlaylist.objects.get()
        assert playlist.spotify_playlist_id == "pl-1"
        assert playlist.name == "Scoperte di test"

        # --- Chiamate outbound attese ------------------------------------------
        called_urls = [c.request.url for c in rsps.calls]
        assert any(u.startswith(f"{ACCOUNTS}/api/token") for u in called_urls)
        assert any("/search?" in u for u in called_urls)
        assert any("/artists/new-1/top-tracks" in u for u in called_urls)
        assert any(u == f"{API}/me/playlists" for u in called_urls)
        assert any(u == f"{API}/playlists/pl-1/items" for u in called_urls)

        # L'add-items ha mandato l'URI del brano salvato.
        add_items_call = next(
            c for c in rsps.calls if c.request.url == f"{API}/playlists/pl-1/items"
        )
        assert b"spotify:track:new-track-1" in add_items_call.request.body


@pytest.mark.django_db
def test_create_playlist_without_saved_tracks_returns_400(db):
    from rest_framework.test import APIClient

    from apps.accounts.models import User

    user = User.objects.create_user(spotify_id="u1")
    api = APIClient()
    api.force_authenticate(user)
    response = api.post("/api/discovery/playlists", {"name": "Vuota"}, format="json")
    assert response.status_code == 400
    assert response.json()["detail"] == "no_saved_tracks"
