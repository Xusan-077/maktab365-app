"""Ochiq va o'quvchi: barcha taqdimotlar — `/api/v1/presentations/…` (yagona API)."""

from django.urls import path

from . import views

urlpatterns = [
    path("presentations/", views.PresentationCatalogView.as_view(), name="presentations"),
    path(
        "presentations/facets/",
        views.PresentationFacetsView.as_view(),
        name="presentations-facets",
    ),
    path(
        "presentations/<uuid:pk>/",
        views.PresentationDetailView.as_view(),
        name="presentation",
    ),
    path(
        "presentations/<uuid:pk>/stats/",
        views.PresentationStatEventView.as_view(),
        name="presentation-stats",
    ),
    path(
        "topics/<uuid:chapter_id>/presentation/",
        views.TopicPresentationView.as_view(),
        name="topic-presentation",
    ),
    path(
        "me/presentation-progress/<uuid:presentation_id>/",
        views.PresentationProgressView.as_view(),
        name="me-presentation-progress",
    ),
]
