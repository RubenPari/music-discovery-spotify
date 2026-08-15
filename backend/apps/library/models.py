"""Cache della libreria Spotify dell'utente e profilo gusti derivato."""

from django.conf import settings
from django.db import models


class LibraryCache(models.Model):
    """Payload grezzi (ma rifiniti) delle chiamate Spotify, con TTL gestito dal service layer."""

    class Kind(models.TextChoices):
        SAVED_TRACKS = "saved_tracks"
        FOLLOWED_ARTISTS = "followed_artists"
        TOP_ARTISTS_SHORT = "top_artists_short"
        TOP_ARTISTS_MEDIUM = "top_artists_medium"
        TOP_ARTISTS_LONG = "top_artists_long"
        TOP_TRACKS_SHORT = "top_tracks_short"
        TOP_TRACKS_MEDIUM = "top_tracks_medium"
        TOP_TRACKS_LONG = "top_tracks_long"
        PLAYLISTS = "playlists"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, related_name="library_caches", on_delete=models.CASCADE
    )
    kind = models.CharField(max_length=32, choices=Kind.choices)
    payload = models.JSONField()
    fetched_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["user", "kind"], name="unique_library_cache_kind")
        ]


class TasteProfile(models.Model):
    """Profilo gusti: pesi sui generi + popolarità media.

    Niente `audio_feature_averages`: l'endpoint Audio Features non è disponibile
    per le app Spotify create dopo il 27/11/2024.
    """

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, related_name="taste_profile", on_delete=models.CASCADE
    )
    top_genres = models.JSONField(default=list)  # [{genre, weight}], pesi normalizzati a somma 1
    top_artists_snapshot = models.JSONField(
        default=list
    )  # top 20 medium-term: {id, name, image_url}
    avg_popularity = models.FloatField(default=0)
    updated_at = models.DateTimeField(auto_now=True)
