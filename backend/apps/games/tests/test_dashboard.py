from datetime import timedelta

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.games.models import GameSession, Option

from .conftest import client_as, make_question

pytestmark = pytest.mark.django_db

URL = "/api/v1/admin/games/dashboard/"
TOPICS_URL = "/api/v1/admin/games/dashboard/topics/"


def session(user, topic=None, game_type="sirli-quti", days_ago=0, finished=True, duration=60):
    item = GameSession.objects.create(user=user, topic=topic, game_type=game_type)
    started = timezone.now() - timedelta(days=days_ago)
    GameSession.objects.filter(pk=item.pk).update(
        started_at=started,
        finished_at=started + timedelta(seconds=duration) if finished else None,
        duration_seconds=duration if finished else None,
    )
    return item


@pytest.mark.parametrize("role,code", [(None, 401), ("student", 403), ("teacher", 403)])
def test_only_staff(role, code):
    client = client_as(role) if role else APIClient()
    assert client.get(URL).status_code == code


def test_empty_dashboard(editor):
    data = editor.get(URL).json()
    assert data["days"] == 30
    assert data["totals"]["sessions"] == 0
    assert data["totals"]["avg_duration_seconds"] is None
    assert len(data["daily"]) == 30
    assert [row["grade"] for row in data["by_grade"]] == list(range(1, 12))
    assert data["coverage"] == []


def test_activity_breakdowns(editor, topics, student):
    algebra = topics.playable()  # 9-sinf, Algebra
    free = topics.free(title="Poytaxtlar", grade=6, questions=8)
    player = student.user
    other = client_as("student", email="other@example.com").user
    session(player, algebra, "sirli-quti", duration=100)
    session(player, algebra, "omad-charhi", duration=200)
    session(other, free, "omad-charhi", finished=False)
    session(other, algebra, "arqon-tortish", days_ago=45)  # davrdan tashqari

    data = editor.get(URL, {"days": 30}).json()
    totals = data["totals"]
    assert totals["sessions"] == 3
    assert totals["finished"] == 2
    assert totals["players"] == 2
    assert totals["avg_duration_seconds"] == 150
    assert {row["game_type"]: row["sessions"] for row in data["by_game"]} == {
        "omad-charhi": 2,
        "sirli-quti": 1,
    }
    grades = {row["grade"]: row["sessions"] for row in data["by_grade"]}
    assert grades[9] == 2 and grades[6] == 1
    subjects = {row["slug"]: row["sessions"] for row in data["by_subject"]}
    assert subjects == {"algebra": 2, None: 1}
    assert data["top_topics"][0]["id"] == str(algebra.pk)
    assert data["top_topics"][0]["sessions"] == 2
    assert sum(day["sessions"] for day in data["daily"]) == 3
    assert data["daily"][-1]["sessions"] == 3

    wide = editor.get(URL, {"days": 90}).json()
    assert wide["totals"]["sessions"] == 4


def test_invalid_period_falls_back(editor):
    assert editor.get(URL, {"days": 12}).json()["days"] == 30


def test_coverage_counts_and_incomplete(editor, topics):
    algebra = topics.playable(questions=8)
    broken = make_question(algebra, 20)
    broken.options.filter(order=3).delete()  # 3 ta variant
    no_text = make_question(algebra, 21)
    Option.objects.filter(question=no_text, order=0).update(text={"uz": ""})
    make_question(algebra, 22, active=False)
    small = topics.free(title="Poytaxtlar", grade=6, questions=3)

    data = editor.get(URL).json()
    assert [group["grade"] for group in data["coverage"]] == [6, 9]
    free_book = data["coverage"][0]["books"][0]
    assert free_book["id"] is None
    assert free_book["topics"] == 1
    assert free_book["playable_topics"] == 0
    assert free_book["problem_topics"] == 1

    book = data["coverage"][1]["books"][0]
    assert book["title"]["uz"] == "Algebra 9"
    assert book["chapters"] == 1
    assert book["topics"] == 1
    assert book["questions"] == 11
    assert book["incomplete_questions"] == 2
    assert book["problem_topics"] == 1

    totals = data["totals"]
    assert totals["topics"] == 2
    assert totals["playable_topics"] == 1
    assert totals["questions"] == 14
    assert totals["incomplete_questions"] == 2

    free_topics = editor.get(TOPICS_URL, {"grade": 6}).json()
    assert [row["id"] for row in free_topics] == [str(small.pk)]
    assert free_topics[0]["questions"] == 3
    assert free_topics[0]["playable"] is False

    rows = editor.get(TOPICS_URL, {"grade": 9, "book": book["id"]}).json()
    assert len(rows) == 1
    topic = rows[0]
    assert topic["id"] == str(algebra.pk)
    assert topic["questions"] == 11
    assert topic["active_questions"] == 10
    assert topic["incomplete_questions"] == 2
    assert topic["playable"] is True

    assert editor.get(TOPICS_URL, {"grade": 6, "book": book["id"]}).json() == []
    assert editor.get(TOPICS_URL, {"grade": 9}).json() == []


def test_coverage_topics_validation_and_access(editor, student):
    assert editor.get(TOPICS_URL).status_code == 400
    assert editor.get(TOPICS_URL, {"grade": 12}).status_code == 400
    assert editor.get(TOPICS_URL, {"grade": 5, "book": "x"}).status_code == 400
    assert student.get(TOPICS_URL, {"grade": 5}).status_code == 403
