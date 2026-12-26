from django.apps import AppConfig


class GamesConfig(AppConfig):
    name = "apps.games"

    def ready(self):
        from . import signals  # noqa: F401
