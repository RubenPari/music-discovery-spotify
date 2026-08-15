"""L'exception handler mappa gli errori Spotify su 502/503 pulite."""

from types import SimpleNamespace

import pytest
import responses
from rest_framework.test import APIClient

from apps.accounts import spotify
from apps.accounts.models import SpotifyToken, User


@pytest.mark.django_db
class TestSpotifyExceptionMapping:
    def _api_with_token(self):
        user = User.objects.create_user(spotify_id="u1")
        token = SpotifyToken(user=user, expires_at="2030-01-01T00:00:00Z")
        token.access_token = "access"
        token.refresh_token = "refresh"
        token.save()
        api = APIClient()
        api.force_authenticate(user)
        return api

    @responses.activate
    def test_persistent_429_becomes_503(self, monkeypatch):
        monkeypatch.setattr(spotify, "time", SimpleNamespace(sleep=lambda _: None))
        for _ in range(spotify.MAX_429_RETRIES + 1):
            responses.get(
                "https://api.spotify.com/v1/me/tracks",
                json={"error": "rate limited"},
                status=429,
            )
        api = self._api_with_token()
        response = api.post("/api/library/sync")
        assert response.status_code == 503
        assert response.json()["detail"] == "spotify_rate_limited"

    @responses.activate
    def test_upstream_500_becomes_502(self):
        responses.get(
            "https://api.spotify.com/v1/me/tracks",
            json={"error": "boom"},
            status=500,
        )
        api = self._api_with_token()
        response = api.post("/api/library/sync")
        assert response.status_code == 502
        assert response.json()["detail"] == "spotify_upstream_error"
