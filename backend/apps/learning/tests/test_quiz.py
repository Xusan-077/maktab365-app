import uuid

import pytest
from rest_framework.test import APIClient

from apps.accounts.services import delete_account
from apps.content.models import PdfBookChapter
from apps.games.models import Difficulty
from apps.games.tests.conftest import make_question
from apps.learning.models import QuestionProgress, QuizSession, TopicProgress
from apps.learning.services.quiz import pick_questions

from .conftest import Catalog, client_for

START = "/api/v1/me/quiz/sessions/"
XP = "/api/v1/me/xp/"


@pytest.fixture
def catalog(db):
    return Catalog()


@pytest.fixture
def chapter(catalog):
    book = catalog.pdf_book(catalog.subject("algebra"), 9, "published")
    return PdfBookChapter.objects.create(book=book, title="Mavzu", page=1)


def fill(chapter, count, **over):
    return [make_question(chapter, n, **over) for n in range(count)]


def start(api, chapter):
    return api.post(START, {"chapter_id": str(chapter.pk)}, format="json")


def answer(api, session, right=True):
    """Joriy savolga to'g'ri yoki xato javob."""
    question = session["question"]
    from apps.games.models import Option

    correct = str(Option.objects.get(question_id=question["id"], is_correct=True).pk)
    option = correct if right else next(o["id"] for o in question["options"] if o["id"] != correct)
    body = {"question_id": question["id"], "option_id": option}
    return api.post(f"{START}{session['id']}/answer/", body, format="json")


def run(api, chapter, pattern):
    """`pattern` — har javob to'g'rimi; oxirgi javob natijasini qaytaradi."""
    session = start(api, chapter).json()
    result = None
    for right in pattern:
        result = answer(api, session, right).json()
        session = result["session"]
    return result


def test_guest_has_no_access(chapter):
    guest = APIClient()
    assert start(guest, chapter).status_code == 401
    assert guest.get(XP).status_code == 401
    assert guest.get(f"/api/v1/pdf-books/{chapter.book_id}/map/").status_code == 401
    body = {"question_id": str(uuid.uuid4()), "option_id": str(uuid.uuid4())}
    url = f"{START}{uuid.uuid4()}/answer/"
    assert guest.post(url, body, format="json").status_code == 401


def test_question_has_no_correct_answer_and_session_resumes(api, chapter):
    fill(chapter, 12)
    first = start(api, chapter).json()
    assert first["total"] == 10
    assert first["lives"] == 3
    assert set(first["question"]) == {"id", "text", "image", "difficulty", "options"}
    assert all(set(option) == {"id", "text"} for option in first["question"]["options"])
    again = start(api, chapter).json()
    assert again["id"] == first["id"]
    assert again["question"] == first["question"]


def test_fewer_than_five_questions(api, chapter):
    fill(chapter, 4)
    response = start(api, chapter)
    assert response.status_code == 409
    assert response.json()["code"] == "not_enough_questions"
    make_question(chapter, 4)
    assert start(api, chapter).json()["total"] == 5


def test_hidden_book_is_404(api, catalog):
    draft = catalog.pdf_book(catalog.subject("fizika"), 9, "draft")
    hidden = PdfBookChapter.objects.create(book=draft, title="Yashirin", page=1)
    fill(hidden, 5)
    assert start(api, hidden).status_code == 404


@pytest.mark.parametrize(
    ("difficulty", "points"),
    [(Difficulty.EASY, 10), (Difficulty.MEDIUM, 15), (Difficulty.HARD, 20)],
)
def test_first_try_xp_by_difficulty(api, chapter, difficulty, points):
    fill(chapter, 5, difficulty=difficulty)
    assert run(api, chapter, [True])["xp"] == points


def test_mistake_then_correct_gives_five_and_solved_gives_zero(api, chapter):
    fill(chapter, 5)
    failed = run(api, chapter, [False, False, False])
    assert failed["session"]["status"] == "failed"
    assert failed["session"]["stars"] == 0
    assert api.get(XP).json() == {"xp": 0}

    # Ikki yangi savol oldinda (15 tadan), keyin uchta xato qilingani (5 tadan).
    again = start(api, chapter).json()
    gained = []
    while again["status"] == "active":
        result = answer(api, again).json()
        gained.append(result["xp"])
        again = result["session"]
    assert gained == [15, 15, 5, 5, 5]

    solved = run(api, chapter, [True] * 5)
    assert solved["xp"] == 0
    assert solved["session"]["xp_earned"] == 0
    assert solved["session"]["total_xp"] == 45


def test_repeated_request_does_not_double_anything(api, chapter):
    fill(chapter, 5)
    session = start(api, chapter).json()
    first = answer(api, session, right=False).json()
    second = answer(api, session, right=False).json()
    assert second["correct"] is False
    assert second["session"]["lives"] == first["session"]["lives"] == 2

    session = second["session"]
    good = answer(api, session).json()
    repeat = answer(api, session).json()
    assert repeat["xp"] == good["xp"] == 15
    assert repeat["session"]["total_xp"] == 15
    assert QuestionProgress.objects.count() == 2


@pytest.mark.parametrize(("mistakes", "stars"), [(0, 3), (1, 2), (2, 1)])
def test_stars(api, chapter, mistakes, stars):
    fill(chapter, 5)
    result = run(api, chapter, [False] * mistakes + [True] * (5 - mistakes))
    assert result["session"]["status"] == "passed"
    assert result["session"]["stars"] == stars
    assert TopicProgress.objects.get().best_stars == stars
    # Yomonroq natija yulduzni kamaytirmaydi.
    run(api, chapter, [False, False, False])
    assert TopicProgress.objects.get().best_stars == stars


def test_failed_run_keeps_xp_and_gives_no_star(api, chapter):
    fill(chapter, 5)
    result = run(api, chapter, [True, False, False, False])
    assert result["session"]["status"] == "failed"
    assert result["session"]["total_xp"] == 15
    assert TopicProgress.objects.get().best_stars == 0


def test_only_the_current_question_and_only_the_owner(api, other_api, chapter):
    fill(chapter, 5)
    session = start(api, chapter).json()
    assert answer(other_api, session).status_code == 404
    other = QuizSession.objects.get().question_ids[1]
    body = {"question_id": other, "option_id": session["question"]["options"][0]["id"]}
    response = api.post(f"{START}{session['id']}/answer/", body, format="json")
    assert response.status_code == 409
    assert response.json()["code"] == "question_mismatch"


def test_selection_order_new_then_wrong_then_solved(user, api, chapter):
    questions = fill(chapter, 12)
    solved, wrong = questions[:2], questions[2:4]
    for question in solved:
        QuestionProgress.objects.create(
            user=user, question=question, solved_at=question.created_at, xp=15
        )
    for question in wrong:
        QuestionProgress.objects.create(user=user, question=question, wrong_count=1)
    picked = pick_questions(user, chapter.pk)
    assert len(picked) == 10
    assert set(picked[8:]) == {str(q.pk) for q in wrong}
    assert not {str(q.pk) for q in solved} & set(picked)


def test_deleted_question_keeps_xp(api, chapter):
    fill(chapter, 5)
    session = start(api, chapter).json()
    answer(api, session)
    QuestionProgress.objects.get().question.delete()
    assert api.get(XP).json() == {"xp": 15}


def test_account_deletion_removes_quiz_data(user, chapter):
    fill(chapter, 5)
    api = client_for(user)
    run(api, chapter, [True])
    delete_account(user)
    assert QuestionProgress.objects.count() == 0
    assert QuizSession.objects.count() == 0


def test_map_marks_chapters_with_enough_questions(api, chapter):
    url = f"/api/v1/pdf-books/{chapter.book_id}/map/"
    fill(chapter, 4)
    assert not any(item["test_available"] for item in api.get(url).json()["items"])
    make_question(chapter, 4)
    [item] = api.get(url).json()["items"]
    assert item["test_available"] is True
