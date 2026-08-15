"""API libreria: sync forzata e profilo gusti."""

from rest_framework.response import Response
from rest_framework.views import APIView

from .models import TasteProfile
from .services import build_taste_profile, sync_library


class SyncView(APIView):
    def post(self, request):
        synced = sync_library(request.user, force=True)
        return Response({"synced": synced})


class ProfileView(APIView):
    def get(self, request):
        user = request.user
        synced = sync_library(user)  # rispetta il TTL: rifetch solo dei kind scaduti
        profile = TasteProfile.objects.filter(user=user).first()
        if synced or profile is None:
            profile = build_taste_profile(user)
        return Response(
            {
                "top_genres": profile.top_genres,
                "top_artists": profile.top_artists_snapshot,
                "avg_popularity": profile.avg_popularity,
                "updated_at": profile.updated_at,
            }
        )
