import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.services import delete_account
from apps.games.models import Difficulty, Option
from apps.learning.models import QuestionProgress, XpEvent
from apps.learning.services.quiz import total_xp

from .test_quiz import answer, catalog, chapter, fill, run, start  # noqa: F401 — fixtures

SUMMARY = "/api/v1/me/mistakes/"
PRACTICE = "/api/v1/me/mistakes/practice/"
ANSWER = "/api/v1/me/mistakes/answer/"

pytestmark = pytest.mark.django_db


def practice(api, question_id, right=True):
    options = Option.objects.filter(question_id=question_id)
    option = next(o for o in options if o.is_correct is right)
    body = {"question_id": str(question_id), "option_id": str(option.pk)}
    return api.post(ANSWER, body, format="json")


def listed(api, **params):
    return [q["id"] for q in api.get(PRACTICE, params).json()["questions"]]


def test_guest_has_no_access():
    for response in (APIClient().get(SUMMARY), APIClient().get(PRACTICE)):
        assert response.status_code == 401


def test_wrong_answer_is_listed_by_subject_and_topic(api, chapter):  # noqa: F811
    fill(chapter, 6)
    run(api, chapter, [False, True, False])
    data = api.get(SUMMARY).json()
    assert data["total"] == 2
    assert data["subjects"][0]["slug"] == "algebra"
    assert data["subjects"][0]["topics"] == [
        {"chapter_id": str(chapter.pk), "title": "Mavzu", "grade": 9, "count": 2}
    ]
    assert len(listed(api)) == 2
    assert len(listed(api, subject="algebra", chapter_id=str(chapter.pk))) == 2
    assert listed(api, subject="boshqa") == []
    assert "is_correct" not in str(api.get(PRACTICE).json())


def test_correct_removes_and_gives_five_only_once(api, user, chapter):  # noqa: F811
    fill(chapter, 6, difficulty=Difficulty.HARD)
    run(api, chapter, [False])
    [question_id] = listed(api)
    still = practice(api, question_id, right=False).json()
    assert (still["correct"], still["xp"], still["remaining"]) == (False, 0, 1)
    solved = practice(api, question_id).json()
    assert (solved["correct"], solved["xp"], solved["total_xp"], solved["remaining"]) == (
        True,
        5,
        5,
        0,
    )
    again = practice(api, question_id).json()
    assert (again["xp"], again["total_xp"]) == (0, 5)
    assert listed(api) == []
    assert total_xp(user) == 5


def test_previously_solved_question_gives_zero(api, user, chapter):  # noqa: F811
    fill(chapter, 5)
    run(api, chapter, [True] * 5)
    before = total_xp(user)
    run(api, chapter, [False])
    [question_id] = listed(api)
    result = practice(api, question_id).json()
    assert (result["xp"], result["total_xp"]) == (0, before)
    assert listed(api) == []


def test_at_most_ten_and_inactive_hidden(api, user, chapter):  # noqa: F811
    questions = fill(chapter, 14)
    run(api, chapter, [False, False, False])
    for question in questions:
        QuestionProgress.objects.update_or_create(
            user=user, question=question, defaults={"mistake_at": timezone.now()}
        )
    assert len(listed(api)) == 10
    for question in questions:
        question.is_active = False
        question.save()
    assert listed(api) == []
    assert api.get(SUMMARY).json() == {"total": 0, "subjects": []}


def test_foreign_or_unknown_question_is_404(api, other_api, chapter):  # noqa: F811
    fill(chapter, 6)
    run(api, chapter, [False])
    [question_id] = listed(api)
    assert practice(other_api, question_id).status_code == 404
    assert not XpEvent.objects.exists()


def test_history_matches_total(api, user, chapter):  # noqa: F811
    fill(chapter, 6)
    run(api, chapter, [True, False, True])
    [question_id] = listed(api)
    practice(api, question_id)
    assert sum(XpEvent.objects.values_list("amount", flat=True)) == total_xp(user) > 0
    delete_account(user)
    assert not XpEvent.objects.exists()


def test_backfill(user, api, chapter):  # noqa: F811
    from importlib import import_module

    from django.apps import apps

    fill(chapter, 6)
    run(api, chapter, [True, False])
    XpEvent.objects.all().delete()
    QuestionProgress.objects.update(mistake_at=None)
    import_module("apps.learning.migrations.0014_backfill_xp_and_mistakes").backfill(apps, None)
    assert sum(XpEvent.objects.values_list("amount", flat=True)) == total_xp(user)
    assert QuestionProgress.objects.filter(mistake_at__isnull=False).count() == 1
