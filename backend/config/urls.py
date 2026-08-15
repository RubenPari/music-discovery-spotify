"""URL principali del progetto."""

from django.http import JsonResponse
from django.urls import include, path


def health(request):
    """Health check per Docker / DigitalOcean (nessuna auth)."""
    return JsonResponse({"status": "ok"})


urlpatterns = [
    path("api/health", health),
    path("api/auth/", include("apps.accounts.urls")),
    path("api/library/", include("apps.library.urls")),
    path("api/discovery/", include("apps.discovery.urls")),
]
