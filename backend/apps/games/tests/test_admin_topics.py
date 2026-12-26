import pytest
from django.db import connection
from django.test.utils import CaptureQueriesContext

from apps.accounts.models import AuditLog
from apps.games.models import GameTopic, Question

from .conftest import client_as, make_question, question_payload

pytestmark = pytest.mark.django_db

URL = "/api/v1/admin/game-topics/"


def detail(topic):
    return f"{URL}{topic.pk}/"


def rows(response):
    assert response.status_code == 200, response.json()
    return response.json()["results"]


@pytest.mark.parametrize(
    ("role", "expected"),
    [(None, 401), ("student", 403), ("teacher", 403), ("editor", 200), ("admin", 200)],
)
def test_list_permission_matrix(db, role, expected):
    assert client_as(role).get(URL).status_code == expected


def test_create_free_topic(editor, catalog):
    geo = catalog.subject("geografiya")
    response = editor.post(
        URL, {"title": "Poytaxtlar", "grade": 6, "subject": "geografiya"}, format="json"
    )
    assert response.status_code == 201, response.json()
    data = response.json()
    assert data["kind"] == "free"
    assert data["title"] == "Poytaxtlar"
    assert data["grade"] == 6
    assert data["subject"]["slug"] == geo.slug
    assert data["textbook"] is None
    assert data["chapter_id"] is None
    assert data["playable"] is False
    assert data["question_count"] == 0
    assert AuditLog.objects.filter(target_type="game_topic", action="create").exists()


def test_free_topic_validation(editor):
    response = editor.post(URL, {"title": "  ", "grade": 12}, format="json")
    assert response.status_code == 400
    assert set(response.json()["details"]) == {"title", "grade"}


def test_free_topic_grade_required(editor):
    response = editor.post(URL, {"title": "Poytaxtlar"}, format="json")
    assert response.status_code == 400
    assert set(response.json()["details"]) == {"grade"}


def test_unknown_chapter_rejected(editor):
    response = editor.post(
        URL, {"chapter_id": "00000000-0000-0000-0000-000000000000"}, format="json"
    )
    assert response.status_code == 400
    assert set(response.json()["details"]) == {"chapter_id"}


def test_create_from_chapter_is_idempotent(editor, topics):
    chapter = topics.chapter(status="draft")
    a = editor.post(URL, {"chapter_id": str(chapter.pk)}, format="json")
    b = editor.post(URL, {"chapter_id": str(chapter.pk)}, format="json")
    assert (a.status_code, b.status_code) == (201, 200)
    assert a.json()["id"] == b.json()["id"] == str(chapter.pk)
    data = a.json()
    assert data["kind"] == "textbook"
    assert data["title"] == chapter.title
    assert data["grade"] == 9
    assert data["textbook"]["id"] == str(chapter.book_id)
    assert data["chapter_id"] == str(chapter.pk)
    assert data["page"] == chapter.page


def test_chapter_position(editor, topics):
    parent = topics.chapter(title="1-bob", page=1)
    child = topics.chapter(book=parent.book, title="Bo'lim", page=2, parent=parent, order=1)
    topics.chapter(book=parent.book, title="Bo'lim 0", page=2, parent=parent, order=0)
    data = editor.post(URL, {"chapter_id": str(child.pk)}, format="json").json()
    assert data["chapter_position"] == "1.2"


def test_list_positions_do_not_add_queries(editor, topics, django_assert_max_num_queries):
    first = topics.playable(title="A", page=1)
    editor.get(URL)
    with CaptureQueriesContext(connection) as single:
        editor.get(URL)
        baseline = len(single)
    parent = topics.chapter(title="1-bob", page=1)
    for n in range(4):
        child = topics.chapter(book=parent.book, title=f"B{n}", page=n + 2, parent=parent, order=n)
        editor.post(URL, {"chapter_id": str(child.pk)}, format="json")
    with django_assert_max_num_queries(baseline):
        data = rows(editor.get(URL))
    positions = {row["title"]: row["chapter_position"] for row in data}
    assert positions == {first.display_title: "1", **{f"B{n}": f"1.{n + 1}" for n in range(4)}}


def test_list_counts_and_playable(editor, topics):
    topic = topics.free(questions=8)
    make_question(topic, 9, active=False)
    row = rows(editor.get(URL))[0]
    assert (row["question_count"], row["active_question_count"], row["playable"]) == (9, 8, True)


def test_inactive_free_topic_not_playable(editor, topics):
    topics.free(questions=8, is_active=False)
    assert rows(editor.get(URL))[0]["playable"] is False


def test_draft_book_topic_not_playable(editor, topics):
    topics.playable(status="draft")
    assert rows(editor.get(URL))[0]["playable"] is False


def test_list_filters(editor, topics, catalog):
    textbook = topics.playable(grade=6)
    free6 = topics.free(title="Poytaxtlar", grade=6)
    topics.free(title="Hayvonlar", grade=3)
    ids = lambda params: {row["id"] for row in rows(editor.get(URL, params))}  # noqa: E731
    assert ids({"grade": 6}) == {str(textbook.pk), str(free6.pk)}
    assert ids({"kind": "free", "grade": 6}) == {str(free6.pk)}
    assert ids({"kind": "textbook"}) == {str(textbook.pk)}
    assert ids({"q": "poytax"}) == {str(free6.pk)}
    assert ids({"q": "kvadrat"}) == {str(textbook.pk)}
    assert len(ids({"grade": "x"})) == 3


def test_patch_free_topic(editor, topics):
    topic = topics.free()
    response = editor.patch(
        detail(topic), {"title": "Davlatlar", "grade": 7, "is_active": False}, format="json"
    )
    assert response.status_code == 200, response.json()
    topic.refresh_from_db()
    assert (topic.title, topic.grade, topic.is_active) == ("Davlatlar", 7, False)


def test_patch_free_topic_clear_subject(editor, topics, catalog):
    topic = topics.free(subject=catalog.subject("geografiya"))
    assert editor.patch(detail(topic), {"subject": None}, format="json").status_code == 200
    topic.refresh_from_db()
    assert topic.subject is None


def test_patch_textbook_topic_rejected(editor, topics):
    topic = topics.playable()
    response = editor.patch(detail(topic), {"title": "x"}, format="json")
    assert response.status_code == 400
    assert response.json()["code"] == "textbook_topic_readonly"


def test_retrieve(editor, topics):
    topic = topics.free()
    assert editor.get(detail(topic)).json()["id"] == str(topic.pk)


def test_delete_cascades_questions(admin, topics):
    topic = topics.free(questions=3)
    assert admin.delete(detail(topic)).status_code == 204
    assert not Question.objects.exists()
    assert not GameTopic.objects.exists()


def test_editor_cannot_delete(editor, topics):
    assert editor.delete(detail(topics.free())).status_code == 403


# --- Savollar endpointlari darslik bo'limi id'si bilan (eski oqim) ---


def test_question_create_autocreates_topic_for_chapter(editor, topics):
    chapter = topics.chapter()
    response = editor.post(
        f"/api/v1/admin/topics/{chapter.pk}/questions/", question_payload(), format="json"
    )
    assert response.status_code == 201
    assert GameTopic.objects.filter(pk=chapter.pk, chapter=chapter).exists()


def test_question_list_for_chapter_without_topic_is_empty(editor, topics):
    chapter = topics.chapter()
    response = editor.get(f"/api/v1/admin/topics/{chapter.pk}/questions/")
    assert response.status_code == 200
    assert response.json() == []
    assert not GameTopic.objects.exists()


def test_question_create_for_free_topic(editor, topics):
    topic = topics.free()
    response = editor.post(
        f"/api/v1/admin/topics/{topic.pk}/questions/", question_payload(), format="json"
    )
    assert response.status_code == 201
    assert topic.questions.count() == 1


def test_question_endpoints_unknown_topic_404(editor):
    response = editor.get("/api/v1/admin/topics/00000000-0000-0000-0000-000000000000/questions/")
    assert response.status_code == 404


def test_list_filter_by_book(editor, topics):
    a = topics.playable(title="A")
    topics.playable(title="B")  # boshqa kitob
    ids = {row["id"] for row in rows(editor.get(URL, {"book": str(a.chapter.book_id)}))}
    assert ids == {str(a.pk)}
    assert len(rows(editor.get(URL, {"book": "not-a-uuid"}))) == 2


def test_list_filter_by_subject(editor, topics, catalog):
    textbook = topics.playable()  # algebra
    free_geo = topics.free(subject=catalog.subject("geografiya"))
    topics.free(title="Fansiz")
    ids = lambda params: {row["id"] for row in rows(editor.get(URL, params))}  # noqa: E731
    assert ids({"subject": "algebra"}) == {str(textbook.pk)}
    assert ids({"subject": "geografiya"}) == {str(free_geo.pk)}
    assert ids({"subject": "yoq"}) == set()


def test_list_filter_by_status(editor, topics):
    playable = topics.playable(title="A")
    needs = topics.playable(title="B", questions=3)
    unpublished = topics.playable(title="C", status="draft")
    hidden = topics.free(questions=8, is_active=False)
    needs_free = topics.free(title="Bo'sh")
    ids = lambda params: {row["id"] for row in rows(editor.get(URL, params))}  # noqa: E731
    assert ids({"status": "playable"}) == {str(playable.pk)}
    assert ids({"status": "needs"}) == {str(needs.pk), str(needs_free.pk)}
    assert ids({"status": "unpublished"}) == {str(unpublished.pk)}
    assert ids({"status": "hidden"}) == {str(hidden.pk)}
    assert len(ids({"status": "x"})) == 5
