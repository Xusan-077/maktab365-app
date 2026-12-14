from django.urls import path

from . import mistake_views, quiz_views, rating_views, views

urlpatterns = [
    path("me/pdf-progress/", views.PdfProgressListView.as_view(), name="me-pdf-progress"),
    path(
        "me/pdf-progress/<str:pdf_book_id>/",
        views.PdfProgressDetailView.as_view(),
        name="me-pdf-progress-detail",
    ),
    path("me/pdf-bookmarks/", views.PdfBookmarkListView.as_view(), name="me-pdf-bookmarks"),
    path(
        "me/pdf-bookmarks/<str:pdf_book_id>/",
        views.PdfBookmarkDetailView.as_view(),
        name="me-pdf-bookmark",
    ),
    path("me/topic-progress/", views.TopicProgressView.as_view(), name="me-topic-progress"),
    path("me/quiz/sessions/", quiz_views.QuizStartView.as_view(), name="me-quiz-start"),
    path(
        "me/quiz/sessions/<uuid:pk>/answer/",
        quiz_views.QuizAnswerView.as_view(),
        name="me-quiz-answer",
    ),
    path("me/xp/", quiz_views.XpView.as_view(), name="me-xp"),
    path("rating/", rating_views.RatingView.as_view(), name="rating"),
    path("rating/leaders/", rating_views.LeadersView.as_view(), name="rating-leaders"),
    path("me/mistakes/", mistake_views.MistakeSummaryView.as_view(), name="me-mistakes"),
    path(
        "me/mistakes/practice/",
        mistake_views.MistakePracticeView.as_view(),
        name="me-mistakes-practice",
    ),
    path(
        "me/mistakes/answer/",
        mistake_views.MistakeAnswerView.as_view(),
        name="me-mistakes-answer",
    ),
    path("me/events/", views.EventView.as_view(), name="me-events"),
    path("me/recent/", views.RecentView.as_view(), name="me-recent"),
    path("me/dashboard/", views.DashboardView.as_view(), name="me-dashboard"),
    path("me/results/", views.ResultsView.as_view(), name="me-results"),
    path(
        "me/teacher/dashboard/",
        views.TeacherDashboardView.as_view(),
        name="me-teacher-dashboard",
    ),
    path("me/goals/", views.GoalListView.as_view(), name="me-goals"),
    path("me/goals/<str:goal_id>/", views.GoalDetailView.as_view(), name="me-goal"),
    path("me/library/", views.LibraryView.as_view(), name="me-library"),
    path("me/merge-guest-data/", views.MergeGuestDataView.as_view(), name="me-merge-guest-data"),
]
