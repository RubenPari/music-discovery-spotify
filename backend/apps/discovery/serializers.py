"""Serializer DRF per discovery: parametri di generazione e item persistiti."""

from rest_framework import serializers

from .models import DiscoveredItem, GeneratedPlaylist


class GenerateParamsSerializer(serializers.Serializer):
    novelty_weight = serializers.FloatField(default=0.5, min_value=0, max_value=1)
    genres_include = serializers.ListField(
        child=serializers.CharField(), default=list, required=False
    )
    genres_exclude = serializers.ListField(
        child=serializers.CharField(), default=list, required=False
    )
    decade = serializers.ChoiceField(
        choices=[f"{y}s" for y in range(1960, 2030, 10)], allow_null=True, required=False
    )
    popularity_min = serializers.IntegerField(default=0, min_value=0, max_value=100)
    popularity_max = serializers.IntegerField(default=100, min_value=0, max_value=100)
    limit = serializers.IntegerField(default=20, min_value=1, max_value=50)
    seed = serializers.IntegerField(allow_null=True, required=False)  # solo per test

    def validate(self, attrs):
        if attrs["popularity_min"] > attrs["popularity_max"]:
            raise serializers.ValidationError("popularity_min non può superare popularity_max")
        return attrs


class DiscoveredItemInputSerializer(serializers.Serializer):
    """Un item generato, come arriva dal frontend al salvataggio o scarto."""

    spotify_id = serializers.CharField(max_length=64)
    item_type = serializers.ChoiceField(choices=DiscoveredItem.ItemType.choices)
    name = serializers.CharField(max_length=255)
    artist_name = serializers.CharField(
        max_length=255, required=False, allow_blank=True, default=""
    )
    image_url = serializers.URLField(required=False, allow_blank=True, default="")
    spotify_url = serializers.URLField()
    uri = serializers.CharField(max_length=128)
    reason = serializers.CharField(max_length=255)
    status = serializers.ChoiceField(
        choices=[
            DiscoveredItem.Status.SAVED,
            DiscoveredItem.Status.DISMISSED,
            DiscoveredItem.Status.LISTENED,
        ],
        required=False,
        default=DiscoveredItem.Status.SAVED,
    )


class DiscoveredItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = DiscoveredItem
        fields = [
            "id",
            "spotify_id",
            "item_type",
            "name",
            "artist_name",
            "image_url",
            "spotify_url",
            "uri",
            "reason",
            "status",
            "created_at",
        ]
        read_only_fields = fields


class ItemStatusSerializer(serializers.Serializer):
    status = serializers.ChoiceField(
        choices=[
            DiscoveredItem.Status.SAVED,
            DiscoveredItem.Status.LISTENED,
            DiscoveredItem.Status.DISMISSED,
        ]
    )


class PlaylistCreateSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=255)
    public = serializers.BooleanField(default=False, required=False)


class GeneratedPlaylistSerializer(serializers.ModelSerializer):
    class Meta:
        model = GeneratedPlaylist
        fields = ["id", "spotify_playlist_id", "name", "spotify_url", "created_at"]
        read_only_fields = fields
