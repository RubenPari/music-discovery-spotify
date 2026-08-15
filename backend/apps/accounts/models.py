"""Utente = account Spotify collegato; token Spotify cifrati at-rest."""

from django.contrib.auth.models import AbstractUser, BaseUserManager
from django.db import models

from . import crypto


class UserManager(BaseUserManager):
    """Nessuna password: l'identità coincide con l'account Spotify."""

    def create_user(self, spotify_id: str, **extra_fields):
        user = self.model(spotify_id=spotify_id, **extra_fields)
        user.set_unusable_password()
        user.save(using=self._db)
        return user

    def create_superuser(self, spotify_id: str, **extra_fields):
        extra_fields.setdefault("is_staff", True)
        extra_fields.setdefault("is_superuser", True)
        return self.create_user(spotify_id, **extra_fields)


class User(AbstractUser):
    username = None
    spotify_id = models.CharField(max_length=64, unique=True)
    display_name = models.CharField(max_length=255, blank=True)
    avatar_url = models.URLField(blank=True)

    USERNAME_FIELD = "spotify_id"
    REQUIRED_FIELDS: list = []

    objects = UserManager()

    def __str__(self):
        return self.display_name or self.spotify_id


class SpotifyToken(models.Model):
    user = models.OneToOneField(User, related_name="spotify_token", on_delete=models.CASCADE)
    access_token_encrypted = models.TextField()
    refresh_token_encrypted = models.TextField()
    expires_at = models.DateTimeField()

    @property
    def access_token(self) -> str:
        return crypto.decrypt(self.access_token_encrypted)

    @access_token.setter
    def access_token(self, value: str) -> None:
        self.access_token_encrypted = crypto.encrypt(value)

    @property
    def refresh_token(self) -> str:
        return crypto.decrypt(self.refresh_token_encrypted)

    @refresh_token.setter
    def refresh_token(self, value: str) -> None:
        self.refresh_token_encrypted = crypto.encrypt(value)
