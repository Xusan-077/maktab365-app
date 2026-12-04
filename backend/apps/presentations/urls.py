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
