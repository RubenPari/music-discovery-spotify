"""Unico modulo che parla con accounts.spotify.com / api.spotify.com.

Gli altri app (library, discovery) usano solo `SpotifyAPIClient` da qui.
Vincolo: app Spotify creata dopo il 27/11/2024 → niente endpoint deprecati
(related artists, recommendations, audio features): qui non devono mai apparire.
"""

import time

import requests
from django.conf import settings
from django.db import transaction
from django.utils import timezone

AUTHORIZE_URL = "https://accounts.spotify.com/authorize"
TOKEN_URL = "https://accounts.spotify.com/api/token"
API_BASE = "https://api.spotify.com/v1"

# Scope minimi richiesti da REQUIREMENTS §3 (esatti).
SCOPES = (
    "user-library-read user-top-read user-follow-read "
    "playlist-read-private playlist-modify-public playlist-modify-private"
)

TIMEOUT = 10
MAX_429_RETRIES = 3


class SpotifyAPIError(Exception):
    """Errore HTTP dalle API Spotify."""

    def __init__(self, status: int, body: str):
        super().__init__(f"Spotify API error {status}: {body[:200]}")
        self.status = status
        self.body = body


class SpotifyRateLimited(SpotifyAPIError):
    """429 persistente oltre i retry consentiti."""


def build_authorize_url(state: str, code_challenge: str) -> str:
    params = {
        "client_id": settings.SPOTIFY_CLIENT_ID,
        "response_type": "code",
        "redirect_uri": settings.SPOTIFY_REDIRECT_URI,
        "scope": SCOPES,
        "state": state,
        "code_challenge_method": "S256",
        "code_challenge": code_challenge,
    }
    return f"{AUTHORIZE_URL}?{requests.compat.urlencode(params)}"


def exchange_code(code: str, code_verifier: str) -> dict:
    """Scambia l'authorization code. PKCE: niente client_secret nella richiesta."""
    response = requests.post(
        TOKEN_URL,
        data={
            "grant_type": "authorization_code",
            "code": code,
            "redirect_uri": settings.SPOTIFY_REDIRECT_URI,
            "client_id": settings.SPOTIFY_CLIENT_ID,
            "code_verifier": code_verifier,
        },
        timeout=TIMEOUT,
    )
    if response.status_code != 200:
        raise SpotifyAPIError(response.status_code, response.text)
    return response.json()


def refresh_spotify_token(spotify_token) -> None:
    """Refresh del token Spotify; persiste l'eventuale refresh token ruotato.

    Se il token è un'istanza ORM persistita, usa una transazione per aggiornare
    i campi e ricaricare lo stato condiviso in modo atomico.
    """
    token_pk = getattr(spotify_token, "pk", None)
    if token_pk:
        with transaction.atomic():
            from .models import SpotifyToken

            token_record = SpotifyToken.objects.select_for_update().get(pk=token_pk)
            response = requests.post(
                TOKEN_URL,
                data={
                    "grant_type": "refresh_token",
                    "refresh_token": token_record.refresh_token,
                    "client_id": settings.SPOTIFY_CLIENT_ID,
                },
                timeout=TIMEOUT,
            )
            if response.status_code != 200:
                raise SpotifyAPIError(response.status_code, response.text)
            data = response.json()
            token_record.access_token = data["access_token"]
            token_record.expires_at = timezone.now() + timezone.timedelta(
                seconds=int(data.get("expires_in", 3600))
            )
            if data.get("refresh_token"):
                token_record.refresh_token = data["refresh_token"]
            token_record.save()
            spotify_token.refresh_from_db()
    else:
        response = requests.post(
            TOKEN_URL,
            data={
                "grant_type": "refresh_token",
                "refresh_token": spotify_token.refresh_token,
                "client_id": settings.SPOTIFY_CLIENT_ID,
            },
            timeout=TIMEOUT,
        )
        if response.status_code != 200:
            raise SpotifyAPIError(response.status_code, response.text)
        data = response.json()
        spotify_token.access_token = data["access_token"]
        spotify_token.expires_at = timezone.now() + timezone.timedelta(
            seconds=int(data.get("expires_in", 3600))
        )
        if data.get("refresh_token"):
            spotify_token.refresh_token = data["refresh_token"]
        if hasattr(spotify_token, "save"):
            spotify_token.save()


class SpotifyAPIClient:
    """Wrapper requests con refresh trasparente su 401 e backoff su 429."""

    def __init__(self, spotify_token):
        self.spotify_token = spotify_token
        self.session = requests.Session()

    @classmethod
    def for_user(cls, user) -> "SpotifyAPIClient":
        return cls(user.spotify_token)

    def get(self, path: str, **kwargs):
        return self._request("GET", path, **kwargs)

    def post(self, path: str, **kwargs):
        return self._request("POST", path, **kwargs)

    def _request(self, method: str, path: str, _refreshed: bool = False, **kwargs):
        url = path if path.startswith("http") else f"{API_BASE}{path}"
        kwargs.setdefault("timeout", TIMEOUT)
        attempts = 0
        while True:
            headers = kwargs.pop("headers", {})
            headers["Authorization"] = f"Bearer {self.spotify_token.access_token}"
            response = self.session.request(method, url, headers=headers, **kwargs)

            if response.status_code == 401 and not _refreshed:
                # Token scaduto: un solo refresh trasparente, poi riprova.
                refresh_spotify_token(self.spotify_token)
                return self._request(method, path, _refreshed=True, **kwargs)

            if response.status_code == 429:
                attempts += 1
                if attempts > MAX_429_RETRIES:
                    raise SpotifyRateLimited(response.status_code, response.text)
                retry_after = int(response.headers.get("Retry-After", "1"))
                time.sleep(min(retry_after, 10))
                continue

            if response.status_code >= 400:
                raise SpotifyAPIError(response.status_code, response.text)
            if response.status_code == 204:
                return None
            return response.json()
