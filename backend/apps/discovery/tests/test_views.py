"""Test delle viste discovery: CRUD item e validazione generate."""

import pytest
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.discovery.models import DiscoveredItem

ITEM = {
    "spotify_id": "t1",
    "item_type": "track",
    "name": "Brano",
    "artist_name": "Artista",
    "image_url": "https://img.example.com/t1",
    "spotify_url": "https://open.spotify.com/track/t1",
    "uri": "spotify:track:t1",
    "reason": "Perché ascolti X (genere: rock)",
}


@pytest.fixture
def user(db):
    return User.objects.create_user(spotify_id="u1")


@pytest.fixture
def api(user):
    client = APIClient()
    client.force_authenticate(user)
    return client


@pytest.mark.django_db
class TestItemsView:
    def test_post_creates_saved_item(self, api, user):
        response = api.post("/api/discovery/items", ITEM, format="json")
        assert response.status_code == 201
        item = DiscoveredItem.objects.get(user=user)
        assert item.status == "saved"
        assert response.json()["spotify_id"] == "t1"

    def test_post_same_item_twice_is_idempotent(self, api, user):
        api.post("/api/discovery/items", ITEM, format="json")
        response = api.post("/api/discovery/items", ITEM, format="json")
        assert response.status_code == 200
        assert DiscoveredItem.objects.filter(user=user).count() == 1

    def test_post_resurrects_dismissed_item(self, api, user):
        DiscoveredItem.objects.create(user=user, status="dismissed", **ITEM)
        response = api.post("/api/discovery/items", ITEM, format="json")
        assert response.status_code == 200
        assert DiscoveredItem.objects.get(user=user).status == "saved"

    def test_post_creates_dismissed_item(self, api, user):
        response = api.post("/api/discovery/items", {**ITEM, "status": "dismissed"}, format="json")
        assert response.status_code == 201
        item = DiscoveredItem.objects.get(user=user)
        assert item.status == "dismissed"
        assert response.json()["status"] == "dismissed"

    def test_get_lists_only_requested_status(self, api, user):
        DiscoveredItem.objects.create(user=user, status="saved", **ITEM)
        DiscoveredItem.objects.create(user=user, status="listened", **{**ITEM, "spotify_id": "t2"})
        response = api.get("/api/discovery/items?status=saved")
        assert [i["spotify_id"] for i in response.json()["items"]] == ["t1"]

    def test_get_supports_limit_and_offset(self, api, user):
        for idx in range(3):
            DiscoveredItem.objects.create(
                user=user,
                status="saved",
                **{**ITEM, "spotify_id": f"t{idx + 1}", "uri": f"spotify:track:t{idx + 1}"}
            )
        response = api.get("/api/discovery/items?status=saved&limit=2&offset=1")
        payload = response.json()
        assert payload["count"] == 3
        assert payload["has_more"] is False
        assert {i["spotify_id"] for i in payload["items"]} == {"t2", "t1"}

    def test_requires_auth(self, db):
        assert APIClient().get("/api/discovery/items").status_code == 401


@pytest.mark.django_db
class TestItemDetailView:
    def test_patch_status(self, api, user):
        item = DiscoveredItem.objects.create(user=user, status="saved", **ITEM)
        response = api.patch(
            f"/api/discovery/items/{item.pk}", {"status": "listened"}, format="json"
        )
        assert response.status_code == 200
        item.refresh_from_db()
        assert item.status == "listened"

    def test_patch_rejects_invalid_status(self, api, user):
        item = DiscoveredItem.objects.create(user=user, status="saved", **ITEM)
        response = api.patch(f"/api/discovery/items/{item.pk}", {"status": "new"}, format="json")
        assert response.status_code == 400

    def test_patch_foreign_item_returns_404(self, api):
        other = User.objects.create_user(spotify_id="other")
        item = DiscoveredItem.objects.create(user=other, status="saved", **ITEM)
        assert (
            api.patch(f"/api/discovery/items/{item.pk}", {"status": "listened"}).status_code == 404
        )

    def test_delete_item(self, api, user):
        item = DiscoveredItem.objects.create(user=user, status="saved", **ITEM)
        assert api.delete(f"/api/discovery/items/{item.pk}").status_code == 204
        assert not DiscoveredItem.objects.filter(pk=item.pk).exists()

    def test_delete_foreign_item_returns_404(self, api):
        other = User.objects.create_user(spotify_id="other")
        item = DiscoveredItem.objects.create(user=other, status="saved", **ITEM)
        assert api.delete(f"/api/discovery/items/{item.pk}").status_code == 404


@pytest.mark.django_db
class TestGenerateView:
    def test_invalid_popularity_range_returns_400(self, api):
        response = api.post(
            "/api/discovery/generate",
            {"popularity_min": 80, "popularity_max": 20},
            format="json",
        )
        assert response.status_code == 400

    def test_empty_library_returns_message(self, api, user, monkeypatch):
        from apps.discovery import views

        monkeypatch.setattr(views, "generate_discoveries", lambda user, params: [])
        response = api.post("/api/discovery/generate", {}, format="json")
        assert response.status_code == 200
        assert response.json() == {"items": [], "message": "library_empty"}
