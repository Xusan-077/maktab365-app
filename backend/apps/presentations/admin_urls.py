from django.urls import path

from . import admin_views as views

urlpatterns = [
    path(
        "presentations/",
        views.PresentationAdminListView.as_view(),
        name="admin-presentations",
    ),
    path(
        "presentations/import/",
        views.PresentationImportView.as_view(),
        name="admin-presentations-import",
    ),
    path(
        "presentations/samples/<str:subject>/",
        views.PresentationSampleView.as_view(),
        name="admin-presentations-sample",
    ),
    path(
        "presentations/<uuid:pk>/",
        views.PresentationAdminDetailView.as_view(),
        name="admin-presentation",
    ),
    path(
        "presentations/<uuid:pk>/export/",
        views.PresentationExportView.as_view(),
        name="admin-presentation-export",
    ),
    path(
        "presentations/<uuid:pk>/publish/",
        views.PresentationPublishView.as_view(),
        name="admin-presentation-publish",
    ),
    path(
        "presentations/<uuid:pk>/unpublish/",
        views.PresentationUnpublishView.as_view(),
        name="admin-presentation-unpublish",
    ),
]
