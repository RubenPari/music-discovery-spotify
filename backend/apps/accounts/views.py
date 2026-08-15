"""Viste auth: login Spotify (PKCE), callback, identità, logout, refresh JWT.

State e code_verifier viaggiano in cookie firmati httpOnly: stateless,
nessuna dipendenza da cache/sessioni server-side.
"""

import base64
import hashlib
import secrets

from django.conf import settings
from django.core.signing import BadSignature
from django.http import HttpResponseRedirect, JsonResponse
from django.utils import timezone
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken

from . import crypto
from .models import SpotifyToken, User
from .spotify import SpotifyAPIClient, SpotifyAPIError, build_authorize_url, exchange_code

STATE_COOKIE = "spotify_oauth_state"
VERIFIER_COOKIE = "spotify_pkce_verifier"
COOKIE_MAX_AGE = 600  # 10 minuti per completare il login


def _set_oauth_cookies(response, state: str, verifier: str) -> None:
    for key, value in ((STATE_COOKIE, state), (VERIFIER_COOKIE, verifier)):
        response.set_signed_cookie(
            key, value, httponly=True, samesite="Lax", max_age=COOKIE_MAX_AGE
        )


def _read_signed_cookie(request, key: str) -> str | None:
    try:
        return request.get_signed_cookie(key)
    except (KeyError, BadSignature):
        return None


class SpotifyLoginView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        state = secrets.token_urlsafe(24)  # 32 caratteri urlsafe
        verifier = secrets.token_urlsafe(48)[:64]
        challenge = (
            base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest())
            .decode()
            .rstrip("=")
        )
        response = HttpResponseRedirect(build_authorize_url(state, challenge))
        _set_oauth_cookies(response, state, verifier)
        return response


class SpotifyCallbackView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        frontend = settings.FRONTEND_URL

        if request.GET.get("error"):
            return HttpResponseRedirect(f"{frontend}/login?error=spotify_denied")

        state = _read_signed_cookie(request, STATE_COOKIE)
        verifier = _read_signed_cookie(request, VERIFIER_COOKIE)
        if not state or not verifier:
            return JsonResponse({"detail": "missing_oauth_cookies"}, status=400)
        if request.GET.get("state") != state:
            return JsonResponse({"detail": "state_mismatch"}, status=400)

        code = request.GET.get("code", "")
        try:
            token_data = exchange_code(code, verifier)
        except SpotifyAPIError:
            return HttpResponseRedirect(f"{frontend}/login?error=spotify_exchange")

        # Profilo Spotify → upsert utente + token cifrato
        client = SpotifyAPIClient(_EphemeralToken(token_data["access_token"]))
        profile = client.get("/me")

        user, _ = User.objects.update_or_create(
            spotify_id=profile["id"],
            defaults={
                "display_name": profile.get("display_name") or "",
                "avatar_url": (profile.get("images") or [{}])[0].get("url", ""),
            },
        )
        SpotifyToken.objects.update_or_create(
            user=user,
            defaults={
                "access_token_encrypted": crypto.encrypt(token_data["access_token"]),
                "refresh_token_encrypted": crypto.encrypt(token_data["refresh_token"]),
                "expires_at": timezone.now()
                + timezone.timedelta(seconds=int(token_data.get("expires_in", 3600))),
            },
        )

        jwt = RefreshToken.for_user(user)
        response = HttpResponseRedirect(
            f"{frontend}/auth/callback#access={jwt.access_token}&refresh={jwt}"
        )
        response.delete_cookie(STATE_COOKIE)
        response.delete_cookie(VERIFIER_COOKIE)
        return response


class _EphemeralToken:
    """Adattatore minimale: permette a SpotifyAPIClient di usare un token fresco
    non ancora persistito (solo per la chiamata /me nel callback)."""

    def __init__(self, access_token: str):
        self.access_token = access_token


class MeView(APIView):
    def get(self, request):
        user = request.user
        return Response(
            {
                "spotify_id": user.spotify_id,
                "display_name": user.display_name,
                "avatar_url": user.avatar_url,
            }
        )


class LogoutView(APIView):
    def post(self, request):
        # Nessuna blacklist: l'invalidazione è lato client (discard dei token).
        return Response(status=205)
