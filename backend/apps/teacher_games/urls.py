from django.urls import path

from . import views

urlpatterns = [
    path("teacher-games/", views.TeacherGameListCreateView.as_view(), name="teacher-games"),
    path("teacher-games/uploads/", views.UploadView.as_view(), name="teacher-games-uploads"),
    path("teacher-games/check/", views.TeacherGameCheckView.as_view(), name="teacher-games-check"),
    path("teacher-games/<uuid:pk>/", views.TeacherGameDetailView.as_view(), name="teacher-game"),
    path(
        "teacher-games/<uuid:pk>/play/",
        views.TeacherGamePlayView.as_view(),
        name="teacher-game-play",
    ),
]
