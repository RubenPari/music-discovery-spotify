from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView

from .views import LogoutView, MeView, SpotifyCallbackView, SpotifyLoginView

urlpatterns = [
    path("spotify/login", SpotifyLoginView.as_view()),
    path("spotify/callback", SpotifyCallbackView.as_view()),
    path("me", MeView.as_view()),
    path("logout", LogoutView.as_view()),
    path("token/refresh", TokenRefreshView.as_view()),
]
