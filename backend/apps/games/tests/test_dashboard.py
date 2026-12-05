from datetime import timedelta

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.content.models import PdfBookChapter
from apps.games.models import GameSession, GameTopic, Option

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
    assert free_book["covered_chapters"] == 1

    book = data["coverage"][1]["books"][0]
    assert book["title"]["uz"] == "Algebra 9"
    assert book["chapters"] == 1
    assert book["covered_chapters"] == 1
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
    assert free_topics[0]["page"] is None

    rows = editor.get(TOPICS_URL, {"grade": 9, "book": book["id"]}).json()
    assert len(rows) == 1
    topic = rows[0]
    assert topic["id"] == str(algebra.pk)
    assert topic["questions"] == 11
    assert topic["active_questions"] == 10
    assert topic["incomplete_questions"] == 2
    assert topic["playable"] is True
    assert topic["level"] == 0

    assert editor.get(TOPICS_URL, {"grade": 6, "book": book["id"]}).json() == []
    assert editor.get(TOPICS_URL, {"grade": 9}).json() == []


def test_coverage_lists_all_book_chapters(editor, topics):
    """Darslikdagi hamma mavzular: o'yini yo'qlari ham (0 savol), daraxt tartibida."""
    algebra = topics.playable(questions=8, title="1-bob", page=1)
    book = algebra.chapter.book
    second = PdfBookChapter.objects.create(book=book, title="2-bob", page=10, order=2)
    child = PdfBookChapter.objects.create(
        book=book, parent=second, title="2.1-bo'lim", page=11, order=3
    )
    empty = GameTopic.for_chapter(
        PdfBookChapter.objects.create(book=book, parent=second, title="2.2", page=12, order=4)
    )
    # Mavzusi umuman yo'q darslik ham ro'yxatda.
    other = topics.chapter(book_title={"uz": "Geometriya 9"}, title="Uchburchak").book

    data = editor.get(URL).json()
    books = {row["title"]["uz"]: row for row in data["coverage"][0]["books"]}
    assert books["Algebra 9"]["chapters"] == 4
    assert books["Algebra 9"]["covered_chapters"] == 1
    assert books["Algebra 9"]["topics"] == 2
    assert books["Algebra 9"]["problem_topics"] == 0  # savolsiz mavzu — muammo emas
    assert books["Geometriya 9"]["chapters"] == 1
    assert books["Geometriya 9"]["covered_chapters"] == 0
    assert books["Geometriya 9"]["topics"] == 0

    rows = editor.get(TOPICS_URL, {"grade": 9, "book": str(book.pk)}).json()
    assert [(row["title"], row["level"], row["questions"]) for row in rows] == [
        ("1-bob", 0, 8),
        ("2-bob", 0, 0),
        ("2.1-bo'lim", 1, 0),
        ("2.2", 1, 0),
    ]
    assert rows[1]["id"] == str(second.pk)
    assert rows[2]["id"] == str(child.pk)
    assert rows[3]["id"] == str(empty.pk)
    assert [row["has_topic"] for row in rows] == [True, False, False, True]
    # Betlar: bob o'z bo'limlarini qamraydi, oxirgisi kitob oxirigacha (12 bet).
    assert [(row["page"], row["end_page"]) for row in rows] == [
        (1, 9),
        (10, 12),
        (11, 11),
        (12, 12),
    ]
    assert all(row["playable"] is False for row in rows[1:])

    other_rows = editor.get(TOPICS_URL, {"grade": 9, "book": str(other.pk)}).json()
    assert [row["title"] for row in other_rows] == ["Uchburchak"]
    assert editor.get(TOPICS_URL, {"grade": 8, "book": str(other.pk)}).json() == []


def test_coverage_topics_validation_and_access(editor, student):
    assert editor.get(TOPICS_URL).status_code == 400
    assert editor.get(TOPICS_URL, {"grade": 12}).status_code == 400
    assert editor.get(TOPICS_URL, {"grade": 5, "book": "x"}).status_code == 400
    assert student.get(TOPICS_URL, {"grade": 5}).status_code == 403
