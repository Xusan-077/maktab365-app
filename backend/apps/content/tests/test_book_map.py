"""Kitob xaritasi: `pdf-books/<id>/map/`, ro'yxatdagi `has_map`, mavzu fon rasmi."""

import pytest
from django.core.files.base import ContentFile
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.content.models import PdfBookChapter
from apps.content.pdf_services import replace_chapters
from apps.content.storage import covers_storage
from apps.games.models import GameTopic, Option, Question
from apps.presentations.models import Presentation, Source, Status

pytestmark = pytest.mark.django_db


@pytest.fixture
def book(catalog):
    return catalog.pdf_book(catalog.subject("algebra"), 9, pages=20)


def topic(book, title="Mavzu", page=1, **over):
    return PdfBookChapter.objects.create(book=book, title=title, page=page, **over)


def add_questions(chapter, count):
    game = GameTopic.for_chapter(chapter)
    for n in range(count):
        question = Question.objects.create(topic=game, text={"uz": f"Savol {n}"})
        Option.objects.bulk_create(
            Option(question=question, text={"uz": str(i)}, is_correct=i == 0, order=i)
            for i in range(4)
        )


def learner():
    client = APIClient()
    user, _ = User.objects.get_or_create(email="oquvchi@example.com")
    client.force_authenticate(user)
    return client


def map_items(book):
    response = learner().get(f"/api/v1/pdf-books/{book.pk}/map/")
    assert response.status_code == 200
    return {item["chapter_id"]: item for item in response.json()["items"]}


def test_only_topics_with_something_to_show_are_listed(book, settings):
    plain = topic(book, "Oddiy")
    playable = topic(book, "O'yinli", 2)
    few = topic(book, "Kam savol", 3)
    add_questions(playable, settings.GAMES_MIN_QUESTIONS)
    add_questions(few, settings.GAMES_MIN_QUESTIONS - 1)

    items = map_items(book)

    assert str(plain.pk) not in items
    # O'yinga yetmaydi, lekin mavzu testi bor (5+ savol).
    assert (items[str(few.pk)]["has_game"], items[str(few.pk)]["test_available"]) == (False, True)
    assert items[str(playable.pk)] == {
        "chapter_id": str(playable.pk),
        "image": None,
        "has_game": True,
        "has_presentation": False,
        "test_available": True,
    }


def test_only_published_presentations_count(book):
    shown = topic(book, "Bor")
    draft = topic(book, "Qoralama", 2)
    for chapter, status in ((shown, Status.PUBLISHED), (draft, Status.DRAFT)):
        Presentation.objects.create(
            chapter=chapter,
            title=chapter.title,
            slug=f"d-{chapter.page}",
            source=Source.PDF,
            status=status,
            page_count=3,
        )

    items = map_items(book)

    assert items[str(shown.pk)]["has_presentation"] is True
    assert str(draft.pk) not in items


def test_image_url_is_returned(book):
    path = covers_storage().save("images/map.webp", ContentFile(b"x"))
    chapter = topic(book, map_image=path)

    assert map_items(book)[str(chapter.pk)]["image"].endswith(".webp")


def test_hidden_book_has_no_map(catalog):
    draft = catalog.pdf_book(catalog.subject("algebra"), 9, "draft")

    assert learner().get(f"/api/v1/pdf-books/{draft.pk}/map/").status_code == 404


def test_map_is_for_signed_in_users_and_never_cached_publicly(book):
    url = f"/api/v1/pdf-books/{book.pk}/map/"

    assert APIClient().get(url).status_code == 401
    assert learner().get(url)["Cache-Control"] == "private, no-store"


def test_list_says_which_books_have_a_map(book, catalog):
    empty = catalog.pdf_book(book.subject, 9)
    topic(book)

    rows = APIClient().get("/api/v1/pdf-books/").json()["results"]

    assert {row["id"]: row["has_map"] for row in rows} == {str(book.pk): True, str(empty.pk): False}


def test_saving_contents_without_image_keeps_it(book):
    path = covers_storage().save("images/map.webp", ContentFile(b"x"))
    chapter = topic(book, map_image=path)

    replace_chapters(book, [{"id": chapter.pk, "title": "Yangi nom", "page": 2}])

    chapter.refresh_from_db()
    assert chapter.map_image.name == path
