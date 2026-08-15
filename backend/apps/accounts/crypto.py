"""Cifratura dei token Spotify at-rest.

La chiave Fernet è derivata da JWT_SECRET (SHA-256 → urlsafe base64): nessuna
variabile d'ambiente aggiuntiva. Ruotare JWT_SECRET invalida i token salvati
(gli utenti rifanno il login — accettabile).
"""

import base64
import hashlib
from functools import lru_cache

from cryptography.fernet import Fernet
from django.conf import settings


@lru_cache(maxsize=4)
def _get_fernet(secret: str) -> Fernet:
    key = base64.urlsafe_b64encode(hashlib.sha256(secret.encode()).digest())
    return Fernet(key)


def get_fernet() -> Fernet:
    return _get_fernet(settings.JWT_SECRET)


def encrypt(value: str) -> str:
    return get_fernet().encrypt(value.encode()).decode()


def decrypt(token: str) -> str:
    return get_fernet().decrypt(token.encode()).decode()
