import pytest
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.core.tests.passwords import TEST_PASSWORD
from apps.games.models import GameTopic, Option, Question
from apps.teacher_games.models import TeacherGame

pytestmark = pytest.mark.django_db


def client_as(role=None, email=None):
    client = APIClient()
    if role:
        user = User.objects.create_user(
            email=email or f"{role}@example.com", password=TEST_PASSWORD
        )
        user.role = role
        user.save()
        client.force_authenticate(user)
        client.user = user
    return client


def question(n=0, **over):
    return {
        "text": f"Savol {n}?",
        "difficulty": "easy",
        "options": [
            {"text": "A", "is_correct": False},
            {"text": "B", "is_correct": True},
            {"text": "C", "is_correct": False},
            {"text": "D", "is_correct": False},
        ],
        **over,
    }


def payload(count=8, **over):
    return {
        "title": "Tarix o'yini",
        "questions": [question(i) for i in range(count)],
        **over,
    }


@pytest.fixture
def teacher():
    return client_as("teacher", "t1@example.com")


@pytest.fixture
def other_teacher():
    return client_as("teacher", "t2@example.com")


def create(client, **over):
    response = client.post("/api/v1/teacher-games/", payload(**over), format="json")
    assert response.status_code == 201, response.data
    return response.data


def test_roles(teacher):
    assert APIClient().get("/api/v1/teacher-games/").status_code in (401, 403)
    student = client_as("student", "s@example.com")
    assert student.get("/api/v1/teacher-games/").status_code == 403
    assert student.post("/api/v1/teacher-games/", payload(), format="json").status_code == 403
    assert teacher.get("/api/v1/teacher-games/").status_code == 200


def test_create_and_list(teacher):
    data = create(teacher)
    assert "game_type" not in data  # format o'ynashda tanlanadi: savollar hamma o'yinda bir xil
    assert len(data["questions"]) == 8
    listing = teacher.get("/api/v1/teacher-games/").data
    assert [(g["id"], g["question_count"]) for g in listing] == [(data["id"], 8)]


def test_validation(teacher):
    post = lambda body: teacher.post("/api/v1/teacher-games/", body, format="json")  # noqa: E731
    assert post(payload(count=7)).status_code == 400  # kamida 8 savol
    assert post(payload(title="")).status_code == 400
    bad = payload()
    bad["questions"][0]["options"].pop()  # 3 variant
    assert post(bad).status_code == 400
    bad = payload()
    bad["questions"][1]["options"][0]["is_correct"] = True  # 2 ta to'g'ri
    assert post(bad).status_code == 400
    bad = payload()
    for option in bad["questions"][2]["options"]:
        option["is_correct"] = False  # to'g'ri yo'q
    assert post(bad).status_code == 400
    assert TeacherGame.objects.count() == 0


def test_update_and_delete(teacher):
    data = create(teacher)
    body = payload(title="Yangi nom")
    body["questions"] = data["questions"][:7] + [question(99)]
    response = teacher.put(f"/api/v1/teacher-games/{data['id']}/", body, format="json")
    assert response.status_code == 200, response.data
    assert response.data["title"] == "Yangi nom"
    kept = {q["id"] for q in response.data["questions"]}
    assert len(kept & {q["id"] for q in data["questions"]}) == 7
    assert teacher.delete(f"/api/v1/teacher-games/{data['id']}/").status_code == 204
    assert teacher.get(f"/api/v1/teacher-games/{data['id']}/").status_code == 404


def test_isolation_between_teachers(teacher, other_teacher):
    data = create(teacher)
    url = f"/api/v1/teacher-games/{data['id']}/"
    assert other_teacher.get("/api/v1/teacher-games/").data == []
    assert other_teacher.get(url).status_code == 404
    assert other_teacher.put(url, payload(), format="json").status_code == 404
    assert other_teacher.delete(url).status_code == 404
    assert other_teacher.get(f"{url}play/").status_code == 404
    assert TeacherGame.objects.filter(pk=data["id"]).exists()


def test_play_and_check(teacher, other_teacher):
    data = create(teacher)
    response = teacher.get(f"/api/v1/teacher-games/{data['id']}/play/?count=8")
    assert response.status_code == 200
    assert response["Cache-Control"] == "private, no-store"
    questions = response.data["questions"]
    assert len(questions) == 8
    first = questions[0]
    assert first["text"] == {"uz": first["text"]["uz"]}
    assert "is_correct" not in first["options"][0]
    assert first["answer_token"].startswith("tg.")
    stored = {o["id"]: o for q in data["questions"] for o in q["options"]}
    correct = next(o["id"] for o in first["options"] if stored[o["id"]]["is_correct"])
    wrong = next(o["id"] for o in first["options"] if o["id"] != correct)

    check = lambda client, token, option: client.post(  # noqa: E731
        "/api/v1/teacher-games/check/",
        {"answer_token": token, "option_id": option},
        format="json",
    )
    ok = check(teacher, first["answer_token"], correct)
    assert ok.status_code == 200 and ok.data["correct"] is True
    bad = check(teacher, first["answer_token"], wrong)
    assert bad.data["correct"] is False and str(bad.data["correct_option_id"]) == correct
    # Begona ustoz va soxta token ishlamaydi.
    assert check(other_teacher, first["answer_token"], correct).status_code == 400
    assert check(teacher, "tg.soxta", correct).status_code == 400
    assert check(teacher, "boshqa", correct).status_code == 400


def test_admin_games_untouched(teacher):
    """Ustoz o'yini admin mavzulari/ochiq `/games` ro'yxatiga tushmaydi (va aksincha)."""
    topic = GameTopic.objects.create(title="Admin mavzusi", grade=5)
    for i in range(8):
        q = Question.objects.create(topic=topic, text={"uz": f"S{i}"})
        for order in range(4):
            Option.objects.create(
                question=q, text={"uz": str(order)}, order=order, is_correct=order == 0
            )
    create(teacher)
    assert teacher.get("/api/v1/teacher-games/").data[0]["title"] == "Tarix o'yini"
    assert (GameTopic.objects.count(), Question.objects.count()) == (1, 8)
    public = APIClient().get("/api/v1/games/topics/").json()
    assert [t["title"] for t in public["results"]] == ["Admin mavzusi"]
