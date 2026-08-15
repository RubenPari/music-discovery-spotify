"""Cifratura dei token Spotify at-rest.

La chiave Fernet è derivata da JWT_SECRET (SHA-256 → urlsafe base64): nessuna
variabile d'ambiente aggiuntiva. Ruotare JWT_SECRET invalida i token salvati
(gli utenti rifanno il login — accettabile).
"""

import base64
import hashlib

from cryptography.fernet import Fernet
from django.conf import settings

FERNET = Fernet(base64.urlsafe_b64encode(hashlib.sha256(settings.JWT_SECRET.encode()).digest()))


def encrypt(value: str) -> str:
    return FERNET.encrypt(value.encode()).decode()


def decrypt(token: str) -> str:
    return FERNET.decrypt(token.encode()).decode()
