"""Kitob xaritasi: `pdf-books/<id>/map/`, ro'yxatdagi `has_map`, mavzu fon rasmi."""

import pytest
from django.core.cache import cache
from django.core.files.base import ContentFile
from rest_framework.test import APIClient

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


def map_items(book):
    response = APIClient().get(f"/api/v1/pdf-books/{book.pk}/map/")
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
    assert str(few.pk) not in items
    assert items[str(playable.pk)] == {
        "chapter_id": str(playable.pk),
        "image": None,
        "has_game": True,
        "has_presentation": False,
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

    assert APIClient().get(f"/api/v1/pdf-books/{draft.pk}/map/").status_code == 404


def test_only_anonymous_map_is_publicly_cacheable(book, catalog, django_user_model):
    draft = catalog.pdf_book(catalog.subject("geometriya"), 9, "draft")
    staff = APIClient()
    staff.force_authenticate(
        django_user_model.objects.create_user(email="s@example.com", password="x", is_staff=True)
    )

    hidden = staff.get(f"/api/v1/pdf-books/{draft.pk}/map/")
    public = APIClient().get(f"/api/v1/pdf-books/{book.pk}/map/")

    assert hidden["Cache-Control"] == "private, no-store"
    assert public["Cache-Control"] == "public, max-age=60"


def test_map_is_offered_only_when_enabled_and_book_has_contents(book, catalog):
    empty = catalog.pdf_book(catalog.subject("geometriya"), 9, "published")
    empty.map_enabled = True
    empty.save()
    topic(book)

    def flags():
        results = APIClient().get("/api/v1/pdf-books/").json()["results"]
        return {item["id"]: item["has_map"] for item in results}

    assert flags() == {str(book.pk): False, str(empty.pk): False}

    book.map_enabled = True
    book.save()
    cache.clear()  # testda `on_commit` ishlamaydi — kontent versiyasi o'zi yangilanmaydi

    assert flags() == {str(book.pk): True, str(empty.pk): False}
    assert APIClient().get(f"/api/v1/pdf-books/{book.pk}/").json()["has_map"] is True


def test_saving_contents_without_image_keeps_it(book):
    path = covers_storage().save("images/map.webp", ContentFile(b"x"))
    chapter = topic(book, map_image=path)

    replace_chapters(book, [{"id": chapter.pk, "title": "Yangi nom", "page": 2}])

    chapter.refresh_from_db()
    assert chapter.map_image.name == path
