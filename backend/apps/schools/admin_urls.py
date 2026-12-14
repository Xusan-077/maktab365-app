from django.urls import path

from . import admin_views as views

urlpatterns = [
    path("schools/", views.AdminSchoolListView.as_view(), name="admin-schools"),
    path("schools/import/", views.AdminSchoolImportView.as_view(), name="admin-schools-import"),
    path("schools/pending/", views.AdminPendingSchoolView.as_view(), name="admin-schools-pending"),
    path(
        "schools/pending/approve/",
        views.AdminApproveSchoolView.as_view(),
        name="admin-schools-approve",
    ),
    path(
        "schools/pending/reject/",
        views.AdminRejectSchoolView.as_view(),
        name="admin-schools-reject",
    ),
    path("schools/<uuid:pk>/", views.AdminSchoolDetailView.as_view(), name="admin-school"),
]
