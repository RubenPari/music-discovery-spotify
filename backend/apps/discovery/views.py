"""API discovery: generazione (read-only) e gestione degli item salvati."""

from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.spotify import SpotifyAPIClient

from .engine import generate_discoveries
from .models import DiscoveredItem, GeneratedPlaylist
from .serializers import (
    DiscoveredItemInputSerializer,
    DiscoveredItemSerializer,
    GeneratedPlaylistSerializer,
    GenerateParamsSerializer,
    ItemStatusSerializer,
    PlaylistCreateSerializer,
)


class GenerateView(APIView):
    def post(self, request):
        params = GenerateParamsSerializer(data=request.data)
        params.is_valid(raise_exception=True)
        items = generate_discoveries(request.user, params.validated_data)
        if not items:
            return Response({"items": [], "message": "library_empty"})
        return Response({"items": items})


class ItemsView(APIView):
    def get(self, request):
        item_status = request.query_params.get("status", DiscoveredItem.Status.SAVED)
        try:
            limit = min(50, max(0, int(request.query_params.get("limit", "0"))))
        except ValueError:
            limit = 0
        try:
            offset = max(0, int(request.query_params.get("offset", "0")))
        except ValueError:
            offset = 0

        items_qs = DiscoveredItem.objects.filter(user=request.user, status=item_status)
        total = items_qs.count()
        if limit > 0:
            items = items_qs[offset : offset + limit]
        else:
            items = items_qs[offset:]

        return Response(
            {
                "items": DiscoveredItemSerializer(items, many=True).data,
                "count": total,
                "offset": offset,
                "limit": limit or total,
                "has_more": offset + len(items) < total,
            }
        )

    def post(self, request):
        data = DiscoveredItemInputSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        target_status = data.validated_data.get("status", DiscoveredItem.Status.SAVED)
        item, created = DiscoveredItem.objects.get_or_create(
            user=request.user,
            spotify_id=data.validated_data["spotify_id"],
            item_type=data.validated_data["item_type"],
            defaults=data.validated_data,
        )
        if not created and item.status != target_status:
            item.status = target_status
            item.save(update_fields=["status"])
        return Response(
            DiscoveredItemSerializer(item).data,
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )


class ItemDetailView(APIView):
    def _get_owned(self, request, pk) -> DiscoveredItem | None:
        return DiscoveredItem.objects.filter(pk=pk, user=request.user).first()

    def patch(self, request, pk):
        item = self._get_owned(request, pk)
        if item is None:
            return Response({"detail": "not_found"}, status=status.HTTP_404_NOT_FOUND)
        data = ItemStatusSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        item.status = data.validated_data["status"]
        item.save(update_fields=["status"])
        return Response(DiscoveredItemSerializer(item).data)

    def delete(self, request, pk):
        item = self._get_owned(request, pk)
        if item is None:
            return Response({"detail": "not_found"}, status=status.HTTP_404_NOT_FOUND)
        item.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class PlaylistsView(APIView):
    MAX_URIS_PER_CALL = 100  # limite dell'endpoint add-items di Spotify

    def get(self, request):
        playlists = GeneratedPlaylist.objects.filter(user=request.user)
        return Response({"playlists": GeneratedPlaylistSerializer(playlists, many=True).data})

    def post(self, request):
        data = PlaylistCreateSerializer(data=request.data)
        data.is_valid(raise_exception=True)

        saved_tracks = DiscoveredItem.objects.filter(
            user=request.user,
            status=DiscoveredItem.Status.SAVED,
            item_type=DiscoveredItem.ItemType.TRACK,
        )
        uris = list(saved_tracks.values_list("uri", flat=True))
        if not uris:
            return Response({"detail": "no_saved_tracks"}, status=status.HTTP_400_BAD_REQUEST)

        client = SpotifyAPIClient.for_user(request.user)
        playlist = client.post(
            "/me/playlists",
            json={
                "name": data.validated_data["name"],
                "public": data.validated_data["public"],
                "description": "Generata da Music Discovery",
            },
        )
        for offset in range(0, len(uris), self.MAX_URIS_PER_CALL):
            client.post(
                f"/playlists/{playlist['id']}/items",
                json={"uris": uris[offset : offset + self.MAX_URIS_PER_CALL]},
            )

        spotify_url = playlist.get("external_urls", {}).get("spotify", "")
        GeneratedPlaylist.objects.create(
            user=request.user,
            spotify_playlist_id=playlist["id"],
            name=data.validated_data["name"],
            spotify_url=spotify_url,
        )
        return Response(
            {
                "spotify_playlist_id": playlist["id"],
                "spotify_url": spotify_url,
                "tracks_added": len(uris),
            },
            status=status.HTTP_201_CREATED,
        )
