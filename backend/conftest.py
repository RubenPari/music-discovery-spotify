"""Fixture globali pytest."""

import pytest


@pytest.fixture(autouse=True)
def _allow_testserver(settings):
    """Il test client Django usa Host: testserver."""
    settings.ALLOWED_HOSTS = ["*"]
