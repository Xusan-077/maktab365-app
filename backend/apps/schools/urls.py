from django.urls import path

from . import views

urlpatterns = [
    path("regions/", views.RegionListView.as_view(), name="regions"),
    path(
        "districts/<int:code>/schools/",
        views.DistrictSchoolListView.as_view(),
        name="district-schools",
    ),
]
