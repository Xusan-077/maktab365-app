from django.urls import path

from . import admin_views as views

question = views.QuestionAdminViewSet.as_view(
    {"get": "retrieve", "patch": "partial_update", "delete": "destroy"}
)

game_topics = views.GameTopicAdminViewSet.as_view({"get": "list", "post": "create"})
game_topic = views.GameTopicAdminViewSet.as_view(
    {"get": "retrieve", "patch": "partial_update", "delete": "destroy"}
)

urlpatterns = [
    path("games/dashboard/", views.GameDashboardView.as_view(), name="admin-games-dashboard"),
    path(
        "games/dashboard/topics/",
        views.GameDashboardTopicsView.as_view(),
        name="admin-games-dashboard-topics",
    ),
    path("game-topics/", game_topics, name="admin-game-topics"),
    path("game-topics/<uuid:pk>/", game_topic, name="admin-game-topic"),
    path(
        "topics/<uuid:topic_id>/questions/",
        views.TopicQuestionsView.as_view(),
        name="admin-topic-questions",
    ),
    path(
        "topics/<uuid:topic_id>/questions/reorder/",
        views.TopicQuestionsReorderView.as_view(),
        name="admin-topic-questions-reorder",
    ),
    path(
        "topics/<uuid:topic_id>/questions/import/",
        views.TopicQuestionsImportView.as_view(),
        name="admin-topic-questions-import",
    ),
    path("questions/<uuid:pk>/", question, name="admin-question"),
]
