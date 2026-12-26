import pytest
from django.core import signing
from rest_framework.test import APIClient

from apps.content.models import Subject
from apps.games import services
from apps.games.models import Option

from .conftest import make_question

pytestmark = pytest.mark.django_db

TOPICS = "/api/v1/games/topics/"
CHECK = "/api/v1/games/check/"


@pytest.fixture
def anon():
    return APIClient()


def results(response):
    assert response.status_code == 200, response.json()
    return response.json()["results"]


def test_topics_require_enough_active_questions(anon, topics):
    ready = topics.playable(8)
    topics.playable(7, title="Kam savolli")
    almost = topics.playable(8, title="Nofaol bilan")
    almost.questions.filter(order=0).update(is_active=False)
    rows = results(anon.get(TOPICS))
    assert [row["id"] for row in rows] == [str(ready.pk)]
    row = rows[0]
    assert row["question_count"] == 8
    assert row["grade"] == 9
    assert row["subject"]["slug"] == "algebra"
    assert row["textbook"]["title"]["uz"] == "Algebra 9"
    assert row["slug"] == services.topic_slug(ready)
    assert row["slug"].startswith("kvadrat-tenglamalar-")


def test_topics_chapter_level_and_parent(anon, topics, django_assert_max_num_queries):
    bob = topics.playable(title="I bob. Kvadrat funksiya", page=3, order=0)
    section = topics.playable(
        book=bob.chapter.book, title="1-§. Ta'rif", page=4, order=1, parent=bob.chapter
    )
    # Bob o'zi o'ynalmasa ham (savolsiz) mavzu uning nomini oladi.
    quiet = topics.chapter(book=bob.chapter.book, title="II bob. Tengsizliklar", page=9, order=2)
    lone = topics.playable(
        book=bob.chapter.book, title="5-§. Oraliq", page=10, order=3, parent=quiet
    )
    free = topics.free(questions=8)
    with django_assert_max_num_queries(4):
        rows = {row["id"]: row for row in results(anon.get(TOPICS))}
    assert rows[str(bob.pk)]["chapter_level"] == 0
    assert rows[str(bob.pk)]["parent_chapter"] is None
    assert rows[str(section.pk)]["chapter_level"] == 1
    assert rows[str(section.pk)]["parent_chapter"] == {
        "id": str(bob.chapter.pk),
        "title": "I bob. Kvadrat funksiya",
    }
    assert rows[str(lone.pk)]["parent_chapter"]["title"] == "II bob. Tengsizliklar"
    assert rows[str(free.pk)]["chapter_level"] is None
    assert rows[str(free.pk)]["parent_chapter"] is None


def test_topics_hide_draft_books(anon, topics):
    topics.playable(status="draft")
    assert results(anon.get(TOPICS)) == []


def test_topics_paginated(anon, topics):
    data = anon.get(TOPICS).json()
    assert set(data) >= {"count", "results"}


@pytest.mark.parametrize(
    "query",
    ["kvadrat", "KVADRAT", "Алгебра", "algebra 9", "квадрат", "Fizika", "Физика", "Physics"],
)
def test_search_all_fields_and_languages(anon, topics, catalog, query):
    physics = Subject.objects.create(
        slug="fizika", title={"uz": "Fizika", "ru": "Физика", "en": "Physics"}
    )
    topics.playable(title="Kvadrat tenglamalar")
    other = topics.playable(title="Harakat", subject=physics, book_title={"uz": "Mexanika"})
    rows = results(anon.get(TOPICS, {"q": query}))
    ids = {row["id"] for row in rows}
    if query.lower() in {"fizika", "физика", "physics"}:
        assert ids == {str(other.pk)}
    else:
        assert str(other.pk) not in ids and len(ids) == 1


def test_filters_grade_and_subject(anon, topics, catalog):
    physics = catalog.subject("fizika")
    a = topics.playable(grade=9)
    b = topics.playable(grade=7, subject=physics)
    assert [r["id"] for r in results(anon.get(TOPICS, {"grade": 7}))] == [str(b.pk)]
    assert [r["id"] for r in results(anon.get(TOPICS, {"subject": "algebra"}))] == [str(a.pk)]
    assert anon.get(TOPICS, {"grade": "x"}).status_code == 400


def test_topic_detail(anon, topics):
    topic = topics.playable(9)
    slug = services.topic_slug(topic)
    data = anon.get(f"{TOPICS}{slug}/").json()
    assert data["id"] == str(topic.pk)
    assert data["slug"] == slug
    assert data["question_count"] == 9
    assert data["textbook"]["title"]["uz"] == "Algebra 9"
    assert anon.get(f"{TOPICS}{topic.pk.hex[:12]}/").status_code == 200


def test_topic_detail_404_when_not_playable(anon, topics):
    few = topics.playable(7)
    draft = topics.playable(status="draft")
    assert anon.get(f"{TOPICS}{services.topic_slug(few)}/").status_code == 404
    assert anon.get(f"{TOPICS}{services.topic_slug(draft)}/").status_code == 404
    assert anon.get(f"{TOPICS}nom-000000000000/").status_code == 404


def test_questions_random_without_correct_flag(anon, topics):
    topic = topics.playable(20)
    slug = services.topic_slug(topic)
    response = anon.get(f"{TOPICS}{slug}/questions/", {"count": 16})
    assert response.status_code == 200
    assert response["Cache-Control"] == "private, no-store"
    data = response.json()
    assert data["topic"]["id"] == str(topic.pk)
    questions = data["questions"]
    assert len(questions) == 16
    assert len({q["id"] for q in questions}) == 16
    assert "is_correct" not in str(data)
    for question in questions:
        assert len(question["options"]) == 4
        assert set(question["options"][0]) == {"id", "text"}
        assert question["answer_token"]


def test_questions_count_clamped_and_capped(anon, topics):
    topic = topics.playable(10)
    slug = services.topic_slug(topic)
    assert len(anon.get(f"{TOPICS}{slug}/questions/", {"count": 1}).json()["questions"]) == 4
    assert len(anon.get(f"{TOPICS}{slug}/questions/").json()["questions"]) == 10


def test_questions_are_shuffled(anon, topics):
    topic = topics.playable(12)
    slug = services.topic_slug(topic)
    orders = {
        tuple(q["id"] for q in anon.get(f"{TOPICS}{slug}/questions/").json()["questions"])
        for _ in range(10)
    }
    assert len(orders) > 1


def test_questions_slug_title_part_is_cosmetic(anon, topics):
    topic = topics.playable()
    short = topic.pk.hex[:12]
    assert anon.get(f"{TOPICS}boshqa-nom-{short}/questions/").status_code == 200
    assert anon.get(f"{TOPICS}{short}/questions/").status_code == 200


@pytest.mark.parametrize("slug", ["yoq", "nom-000000000000", "nom-zzzzzzzzzzzz"])
def test_questions_unknown_slug_404(anon, topics, slug):
    topics.playable()
    assert anon.get(f"{TOPICS}{slug}/questions/").status_code == 404


def test_questions_not_enough_404(anon, topics):
    topic = topics.playable(7)
    assert anon.get(f"{TOPICS}{services.topic_slug(topic)}/questions/").status_code == 404


def test_check_answer(anon, topics):
    topic = topics.playable()
    slug = services.topic_slug(topic)
    question = anon.get(f"{TOPICS}{slug}/questions/").json()["questions"][0]
    correct = Option.objects.get(question_id=question["id"], is_correct=True)
    wrong = Option.objects.filter(question_id=question["id"], is_correct=False).first()
    token = question["answer_token"]

    ok = anon.post(CHECK, {"answer_token": token, "option_id": str(correct.pk)}, format="json")
    assert ok.json() == {"correct": True, "correct_option_id": str(correct.pk)}
    bad = anon.post(CHECK, {"answer_token": token, "option_id": str(wrong.pk)}, format="json")
    assert bad.json() == {"correct": False, "correct_option_id": str(correct.pk)}


def test_token_does_not_reveal_answer(topics):
    question = make_question(topics.chapter(), correct=2)
    payload = signing.loads(services.answer_token(question), salt=services.ANSWER_TOKEN_SALT)
    assert payload == {"q": question.pk.hex}


@pytest.mark.parametrize("case", ["tampered", "foreign_option", "expired", "garbage"])
def test_check_rejects_bad_tokens(anon, topics, settings, case):
    a = make_question(topics.chapter(), 0)
    b = make_question(topics.chapter(title="Boshqa"), 1)
    token = services.answer_token(a)
    option = a.options.first().pk
    if case == "tampered":
        token = services.answer_token(b)[:-2] + "xx"
    elif case == "foreign_option":
        option = b.options.first().pk
    elif case == "expired":
        settings.GAMES_ANSWER_TOKEN_MAX_AGE = -1
    else:
        token = "nonsense"
    response = anon.post(CHECK, {"answer_token": token, "option_id": str(option)}, format="json")
    assert response.status_code == 400
    assert response.json()["code"] == "invalid_answer_token"


def test_check_unknown_option_validation(anon):
    response = anon.post(CHECK, {"answer_token": "x", "option_id": "nope"}, format="json")
    assert response.status_code == 400
    assert response.json()["code"] == "validation_error"


# --- GameTopic: eski havolalar va erkin mavzular ---


def test_old_chapter_slug_still_resolves(anon, topics):
    topic = topics.playable(title="Kvadrat tenglamalar")
    slug = f"kvadrat-tenglamalar-{topic.chapter_id.hex[:12]}"
    assert anon.get(f"{TOPICS}{slug}/").status_code == 200
    assert anon.get(f"{TOPICS}{slug}/questions/").status_code == 200


def test_free_topic_listed_with_null_textbook(anon, topics):
    topic = topics.free(title="Poytaxtlar", grade=6, questions=8)
    rows = results(anon.get(TOPICS, {"grade": 6}))
    assert [row["id"] for row in rows] == [str(topic.pk)]
    row = rows[0]
    assert row["kind"] == "free"
    assert row["title"] == "Poytaxtlar"
    assert row["grade"] == 6
    assert row["textbook"] is None
    assert row["subject"] is None
    assert row["slug"].startswith("poytaxtlar-")


def test_textbook_topic_kind(anon, topics):
    topics.playable()
    assert results(anon.get(TOPICS))[0]["kind"] == "textbook"


def test_free_topic_subject_filter(anon, topics, catalog):
    geo = catalog.subject("geografiya")
    topic = topics.free(subject=geo, questions=8)
    topics.free(title="Boshqa", questions=8)
    assert [r["id"] for r in results(anon.get(TOPICS, {"subject": "geografiya"}))] == [
        str(topic.pk)
    ]


def test_inactive_free_topic_hidden(anon, topics):
    topic = topics.free(questions=8, is_active=False)
    assert results(anon.get(TOPICS)) == []
    assert anon.get(f"{TOPICS}{services.topic_slug(topic)}/").status_code == 404


def test_free_topic_needs_enough_questions(anon, topics):
    topics.free(questions=7)
    assert results(anon.get(TOPICS)) == []


def test_free_topic_search_by_title(anon, topics):
    topic = topics.free(title="Poytaxtlar", questions=8)
    topics.playable(title="Kvadrat tenglamalar")
    assert [r["id"] for r in results(anon.get(TOPICS, {"q": "poytax"}))] == [str(topic.pk)]


def test_free_topic_questions_playable(anon, topics):
    topic = topics.free(questions=8)
    data = anon.get(f"{TOPICS}{services.topic_slug(topic)}/questions/", {"count": 8}).json()
    assert len(data["questions"]) == 8


def test_topics_ordered_by_grade_across_kinds(anon, topics):
    a = topics.playable(grade=9)
    b = topics.free(grade=5, questions=8)
    assert [r["id"] for r in results(anon.get(TOPICS))] == [str(b.pk), str(a.pk)]


FACETS = "/api/v1/games/topics/facets/"


def test_facets_count_playable_topics(anon, topics, catalog):
    physics = catalog.subject("fizika")
    topics.playable(grade=9)
    topics.playable(grade=9, title="Parabola")
    topics.playable(grade=7, subject=physics)
    topics.playable(7, grade=7, title="Kam savolli")
    topics.free(title="Poytaxtlar", grade=6, questions=8)
    body = anon.get(FACETS).json()
    assert body["total"] == 4
    assert body["grades"] == [
        {"grade": 6, "count": 1},
        {"grade": 7, "count": 1},
        {"grade": 9, "count": 2},
    ]
    # Fansiz erkin mavzu fanlar ro'yxatiga kirmaydi.
    assert sorted((row["slug"], row["count"]) for row in body["subjects"]) == [
        ("algebra", 2),
        ("fizika", 1),
    ]


def test_facets_cross_filter(anon, topics, catalog):
    physics = catalog.subject("fizika")
    topics.playable(grade=9)
    topics.playable(grade=7, subject=physics)
    body = anon.get(FACETS, {"grade": 7}).json()
    assert [row["slug"] for row in body["subjects"]] == ["fizika"]
    assert [row["grade"] for row in body["grades"]] == [7, 9]
    body = anon.get(FACETS, {"subject": "algebra"}).json()
    assert body["grades"] == [{"grade": 9, "count": 1}]
    assert body["total"] == 2
    body = anon.get(FACETS, {"q": "zzz"}).json()
    assert body == {"total": 0, "grades": [], "subjects": []}


def test_topics_per_subject_preview(anon, topics, catalog):
    first = topics.playable(title="A0", page=1, order=0)
    algebra = [first] + [
        topics.playable(book=first.chapter.book, title=f"A{n}", page=n + 1, order=n)
        for n in range(1, 6)
    ]
    physics = catalog.subject("fizika")
    physics.order = 2  # algebradan keyin (teng tartibda fan id'si — tasodifiy UUID)
    physics.save(update_fields=["order"])
    p0 = topics.playable(title="F0", subject=physics, page=1, order=0)
    phys = [p0, topics.playable(book=p0.chapter.book, title="F1", page=2, order=1)]
    # Boshqa sinfdagi algebra mavzusi 9-sinfdan keyin keladi (sinf bo'yicha tartib).
    later = topics.playable(title="A10", grade=10, page=1)

    rows = results(anon.get(TOPICS, {"per_subject": 4, "page_size": 100}))
    ids = [row["id"] for row in rows]
    assert ids[:4] == [str(t.pk) for t in algebra[:4]]
    assert set(ids[4:]) == {str(t.pk) for t in phys}
    assert str(later.pk) not in ids

    # Sinf filtri bilan — shu sinfdagi har fan boshidan.
    rows = results(anon.get(TOPICS, {"per_subject": 4, "grade": 10}))
    assert [row["id"] for row in rows] == [str(later.pk)]

    # Fan bo'yicha keyingi sahifalar oddiy ro'yxatda (preview'siz).
    rows = results(anon.get(TOPICS, {"subject": "algebra", "page_size": 10}))
    assert [row["id"] for row in rows] == [str(t.pk) for t in [*algebra, later]]

    assert anon.get(TOPICS, {"per_subject": "x"}).status_code == 400


@pytest.mark.parametrize("path", [TOPICS, f"{TOPICS}facets/"])
def test_topics_cache_follows_questions(
    anon, topics, path, django_assert_num_queries, django_capture_on_commit_callbacks
):
    topic = topics.playable(8)
    before = anon.get(path).json()
    with django_assert_num_queries(0):
        assert anon.get(path).json() == before
    with django_capture_on_commit_callbacks(execute=True):
        topic.questions.first().delete()
    after = anon.get(path).json()
    assert after != before
    assert after.get("results", after.get("grades")) == []
