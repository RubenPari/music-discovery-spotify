from django.urls import path

from .views import ProfileView, SyncView

urlpatterns = [
    path("sync", SyncView.as_view()),
    path("profile", ProfileView.as_view()),
]
