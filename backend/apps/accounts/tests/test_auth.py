"""Test del flusso OAuth PKCE e del client Spotify (HTTP mockato con responses)."""

import re
from types import SimpleNamespace
from urllib.parse import parse_qs, urlparse

import pytest
import responses

from apps.accounts import spotify
from apps.accounts.models import SpotifyToken, User
from apps.accounts.spotify import SpotifyAPIClient, SpotifyRateLimited

TOKEN_URL = "https://accounts.spotify.com/api/token"
ME_URL = "https://api.spotify.com/v1/me"


@pytest.fixture(autouse=True)
def _spotify_settings(settings):
    settings.SPOTIFY_CLIENT_ID = "test-client-id"
    settings.SPOTIFY_REDIRECT_URI = "http://localhost/api/auth/spotify/callback"
    settings.FRONTEND_URL = "http://localhost"


def _do_login(client):
    """Chiama la login view e restituisce (redirect_url, state)."""
    response = client.get("/api/auth/spotify/login")
    assert response.status_code == 302
    query = parse_qs(urlparse(response.url).query)
    return response.url, query["state"][0]


@pytest.mark.django_db
class TestLoginView:
    def test_redirects_to_spotify_with_pkce_and_sets_cookies(self, client):
        url, state = _do_login(client)

        assert url.startswith("https://accounts.spotify.com/authorize?")
        query = parse_qs(urlparse(url).query)
        assert query["client_id"] == ["test-client-id"]
        assert query["response_type"] == ["code"]
        assert query["code_challenge_method"] == ["S256"]
        assert query["code_challenge"][0]  # presente
        assert "user-library-read" in query["scope"][0]
        assert "playlist-modify-private" in query["scope"][0]
        assert re.fullmatch(r"[\w\-]{32}", state)

    def test_sets_signed_httponly_cookies(self, client):
        response = client.get("/api/auth/spotify/login")
        for name in ("spotify_oauth_state", "spotify_pkce_verifier"):
            cookie = response.cookies[name]
            assert cookie["httponly"]
            assert cookie["samesite"] == "Lax"
            assert cookie["max-age"] == 600


@pytest.mark.django_db
class TestCallbackView:
    @responses.activate
    def test_happy_path_creates_user_and_encrypted_token(self, client):
        _, state = _do_login(client)
        responses.post(
            TOKEN_URL,
            json={"access_token": "BQ-access", "refresh_token": "AQ-refresh", "expires_in": 3600},
        )
        responses.get(
            ME_URL,
            json={
                "id": "spotify-user-1",
                "display_name": "Ruben",
                "images": [{"url": "https://i.scdn.co/avatar"}],
            },
        )

        response = client.get(f"/api/auth/spotify/callback?state={state}&code=auth-code")

        assert response.status_code == 302
        assert response.url.startswith("http://localhost/auth/callback#access=")
        assert "&refresh=" in response.url

        user = User.objects.get(spotify_id="spotify-user-1")
        assert user.display_name == "Ruben"
        assert user.avatar_url == "https://i.scdn.co/avatar"

        token = user.spotify_token
        # At-rest cifrato: il ciphertext non contiene i token in chiaro…
        assert "BQ-access" not in token.access_token_encrypted
        assert "AQ-refresh" not in token.refresh_token_encrypted
        # …ma la decifratura fa round-trip.
        assert token.access_token == "BQ-access"
        assert token.refresh_token == "AQ-refresh"

        # PKCE: nessun client_secret nel body dello scambio.
        token_request_body = responses.calls[0].request.body
        assert "client_secret" not in token_request_body
        assert "code_verifier=" in token_request_body

    def test_state_mismatch_returns_400(self, client):
        _do_login(client)
        response = client.get("/api/auth/spotify/callback?state=wrong&code=x")
        assert response.status_code == 400
        assert response.json()["detail"] == "state_mismatch"

    def test_missing_cookies_returns_400(self, client):
        response = client.get("/api/auth/spotify/callback?state=x&code=y")
        assert response.status_code == 400
        assert response.json()["detail"] == "missing_oauth_cookies"

    def test_spotify_error_redirects_to_login(self, client):
        response = client.get("/api/auth/spotify/callback?error=access_denied")
        assert response.status_code == 302
        assert response.url == "http://localhost/login?error=spotify_denied"

    @responses.activate
    def test_exchange_failure_redirects_to_login(self, client):
        _, state = _do_login(client)
        responses.post(TOKEN_URL, json={"error": "invalid_grant"}, status=400)
        response = client.get(f"/api/auth/spotify/callback?state={state}&code=bad")
        assert response.status_code == 302
        assert response.url == "http://localhost/login?error=spotify_exchange"


@pytest.mark.django_db
class TestSpotifyAPIClient:
    def _make_client(self):
        user = User.objects.create_user(spotify_id="u1")
        token = SpotifyToken(user=user, expires_at="2030-01-01T00:00:00Z")
        token.access_token = "old-access"
        token.refresh_token = "refresh-1"
        token.save()
        return SpotifyAPIClient.for_user(user), token

    @responses.activate
    def test_401_triggers_refresh_and_retries_with_new_token(self, monkeypatch):
        client, token = self._make_client()
        responses.get(ME_URL, json={"error": "expired"}, status=401)
        responses.post(TOKEN_URL, json={"access_token": "new-access", "expires_in": 3600})
        responses.get(ME_URL, json={"id": "u1"})

        assert client.get("/me") == {"id": "u1"}

        second_call_auth = responses.calls[2].request.headers["Authorization"]
        assert second_call_auth == "Bearer new-access"
        token.refresh_from_db()
        assert token.access_token == "new-access"

    @responses.activate
    def test_429_honors_retry_after(self, monkeypatch):
        client, _ = self._make_client()
        sleeps = []
        monkeypatch.setattr(spotify, "time", SimpleNamespace(sleep=sleeps.append))
        responses.get(
            ME_URL, json={"error": "rate limited"}, status=429, headers={"Retry-After": "7"}
        )
        responses.get(ME_URL, json={"id": "u1"})

        assert client.get("/me") == {"id": "u1"}
        assert sleeps == [7]

    @responses.activate
    def test_429_beyond_max_retries_raises(self, monkeypatch):
        client, _ = self._make_client()
        monkeypatch.setattr(spotify, "time", SimpleNamespace(sleep=lambda _: None))
        for _ in range(spotify.MAX_429_RETRIES + 1):
            responses.get(ME_URL, json={"error": "rate limited"}, status=429)

        with pytest.raises(SpotifyRateLimited):
            client.get("/me")
