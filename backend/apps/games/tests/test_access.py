"""O'yin va so'z o'yini API'si: mehmon 401, o'quvchi 403, ustoz (va xodimlar) kiradi."""

import pytest

from apps.games import services

from .conftest import client_as

pytestmark = pytest.mark.django_db

GETS = [
    "/api/v1/games/topics/",
    "/api/v1/games/topics/facets/",
    "/api/v1/games/topics/{slug}/",
    "/api/v1/games/topics/{slug}/questions/",
    "/api/v1/vocabulary/summary/",
    "/api/v1/vocabulary/sets/?language=en&level=A1",
    "/api/v1/vocabulary/round/?language=en&levels=A1",
]
POSTS = ["/api/v1/games/check/", "/api/v1/games/sessions/"]
ALLOWED = ["teacher", "editor", "admin"]


@pytest.mark.parametrize(("role", "expected"), [(None, 401), ("student", 403)])
def test_blocked(topics, role, expected):
    client = client_as(role)
    slug = services.topic_slug(topics.playable())
    for path in GETS:
        assert client.get(path.format(slug=slug)).status_code == expected, path
    for path in POSTS:
        assert client.post(path, {}, format="json").status_code == expected, path


@pytest.mark.parametrize("role", ALLOWED)
def test_allowed(topics, role):
    client = client_as(role)
    slug = services.topic_slug(topics.playable())
    for path in GETS:
        assert client.get(path.format(slug=slug)).status_code == 200, path
