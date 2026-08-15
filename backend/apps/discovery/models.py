"""Elementi scoperti dall'utente e playlist generate dall'app."""

from django.conf import settings
from django.db import models


class DiscoveredItem(models.Model):
    class ItemType(models.TextChoices):
        TRACK = "track"
        ARTIST = "artist"
        ALBUM = "album"

    class Status(models.TextChoices):
        NEW = "new"
        SAVED = "saved"
        DISMISSED = "dismissed"
        LISTENED = "listened"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, related_name="discovered_items", on_delete=models.CASCADE
    )
    spotify_id = models.CharField(max_length=64)
    item_type = models.CharField(max_length=8, choices=ItemType.choices)
    name = models.CharField(max_length=255)
    artist_name = models.CharField(max_length=255, blank=True)
    image_url = models.URLField(blank=True)
    spotify_url = models.URLField()
    uri = models.CharField(max_length=128)  # URI Spotify, serve per aggiungere alle playlist
    reason = models.CharField(max_length=255)
    status = models.CharField(max_length=16, choices=Status.choices, default=Status.NEW)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["user", "spotify_id", "item_type"], name="unique_discovered_item"
            )
        ]
        ordering = ["-created_at"]


class GeneratedPlaylist(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, related_name="generated_playlists", on_delete=models.CASCADE
    )
    spotify_playlist_id = models.CharField(max_length=64)
    name = models.CharField(max_length=255)
    spotify_url = models.URLField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
