"""Exception handler DRF: mappa gli errori Spotify su risposte HTTP pulite."""

from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import exception_handler

from .spotify import SpotifyAPIError, SpotifyRateLimited


def spotify_exception_handler(exc, context):
    if isinstance(exc, SpotifyRateLimited):
        return Response(
            {"detail": "spotify_rate_limited"}, status=status.HTTP_503_SERVICE_UNAVAILABLE
        )
    if isinstance(exc, SpotifyAPIError):
        return Response(
            {"detail": "spotify_upstream_error", "status": exc.status},
            status=status.HTTP_502_BAD_GATEWAY,
        )
    return exception_handler(exc, context)
