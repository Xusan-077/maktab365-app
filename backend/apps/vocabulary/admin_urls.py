from django.urls import path

from . import admin_views as views

word_list = views.WordAdminViewSet.as_view({"get": "list", "post": "create"})
word_detail = views.WordAdminViewSet.as_view(
    {"get": "retrieve", "patch": "partial_update", "delete": "destroy"}
)

urlpatterns = [
    path("vocabulary/", word_list, name="admin-vocabulary"),
    path("vocabulary/bulk/", views.BulkView.as_view(), name="admin-vocabulary-bulk"),
    path("vocabulary/import/", views.ImportView.as_view(), name="admin-vocabulary-import"),
    path("vocabulary/export/", views.ExportView.as_view(), name="admin-vocabulary-export"),
    path("vocabulary/sample/", views.SampleView.as_view(), name="admin-vocabulary-sample"),
    path("vocabulary/stats/", views.StatsView.as_view(), name="admin-vocabulary-stats"),
    path("vocabulary/<uuid:pk>/", word_detail, name="admin-vocabulary-word"),
]
