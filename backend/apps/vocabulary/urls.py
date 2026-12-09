from django.urls import path

from . import views

urlpatterns = [
    path("vocabulary/summary/", views.SummaryView.as_view(), name="vocabulary-summary"),
    path("vocabulary/sets/", views.SetListView.as_view(), name="vocabulary-sets"),
    path("vocabulary/sets/<int:number>/", views.SetDetailView.as_view(), name="vocabulary-set"),
    path("vocabulary/round/", views.RoundView.as_view(), name="vocabulary-round"),
]
