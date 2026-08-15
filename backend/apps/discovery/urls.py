from django.urls import path

from .views import GenerateView, ItemDetailView, ItemsView, PlaylistsView

urlpatterns = [
    path("generate", GenerateView.as_view()),
    path("items", ItemsView.as_view()),
    path("items/<int:pk>", ItemDetailView.as_view()),
    path("playlists", PlaylistsView.as_view()),
]
