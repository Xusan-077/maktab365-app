"""Ochiq taqdimotlar katalogi (`/taqdimotlar`): ro'yxat va filtr sonlari."""

import pytest

from apps.content.models import PdfBookChapter
from apps.presentations.models import Status

from .conftest import client_as, sample_slides

pytestmark = pytest.mark.django_db

URL = "/api/v1/presentations/"
FACETS_URL = "/api/v1/presentations/facets/"


@pytest.fixture
def world(decks):
    """9-sinf algebra (2 mavzu), 6-sinf biologiya (1), qoralama taqdimot va qoralama kitob."""
    catalog = decks.catalog
    algebra = catalog.subject("algebra")
    bio = catalog.subject("biologiya")
    algebra_book = catalog.pdf_book(algebra, grade=9)
    bio_book = catalog.pdf_book(bio, grade=6, title={"uz": "Biologiya 6"})
    hidden_book = catalog.pdf_book(algebra, grade=7, status="draft")

    def chapter(book, title, page):
        return PdfBookChapter.objects.create(book=book, title=title, page=page)

    late = decks.deck(chapter(algebra_book, "Parabola", 40), title="Parabola")
    early = decks.deck(chapter(algebra_book, "Kvadrat tenglama", 10), title="Kvadrat tenglama")
    cell = decks.deck(
        chapter(bio_book, "Hujayra", 5), title="Hujayra tuzilishi", slides=sample_slides("bio")
    )
    decks.deck(chapter(algebra_book, "Qoralama", 60), status=Status.DRAFT, title="Qoralama")
    decks.deck(chapter(hidden_book, "Yashirin", 3), title="Yashirin kitob")
    return {"early": early, "late": late, "cell": cell}


def titles(response) -> list[str]:
    return [item["title"] for item in response.json()["results"]]


def test_only_published_decks_of_published_books_in_textbook_order(world):
    response = client_as().get(URL)
    assert response.status_code == 200
    assert response["Cache-Control"] == "public, max-age=60"
    # Sinf → darslikdagi bet tartibi; qoralamalar va yashirin kitob yo'q.
    assert titles(response) == ["Hujayra tuzilishi", "Kvadrat tenglama", "Parabola"]


def test_staff_sees_the_same_public_catalog(world):
    assert titles(client_as("admin").get(URL)) == [
        "Hujayra tuzilishi",
        "Kvadrat tenglama",
        "Parabola",
    ]


def test_card_shape_has_summary_and_counts_without_slides(world):
    item = client_as().get(URL).json()["results"][1]
    deck = world["early"]
    assert "slides" not in item
    assert item["chapter_id"] == str(deck.chapter_id)
    assert item["chapter_title"] == "Kvadrat tenglama"
    assert item["book"]["slug"] == deck.chapter.book.slug
    assert item["book"]["subject"] == {"slug": "algebra", "title": {"uz": "Algebra"}}
    assert item["slide_count"] == 13
    assert item["summary"] == deck.slides[0]["intro"]
    assert item["slide_types"][0] == "title"
    assert len(item["slide_types"]) == len(set(item["slide_types"]))
    assert item["interactive_count"] >= 1
    assert item["quiz_questions"] >= 1


@pytest.mark.parametrize(
    ("query", "expected"),
    [
        ("grade=6", ["Hujayra tuzilishi"]),
        ("subject=algebra", ["Kvadrat tenglama", "Parabola"]),
        ("q=parab", ["Parabola"]),
        ("q=биология", ["Hujayra tuzilishi"]),  # kirill so'rov — lotin nomi bo'yicha
        ("q=algebra&grade=6", []),
    ],
)
def test_filters(world, query, expected):
    assert titles(client_as().get(f"{URL}?{query}")) == expected


def test_facets_count_only_what_has_decks(world):
    body = client_as().get(FACETS_URL).json()
    assert body["total"] == 3
    assert body["grades"] == [{"grade": 6, "count": 1}, {"grade": 9, "count": 2}]
    assert [(row["slug"], row["count"]) for row in body["subjects"]] == [
        ("algebra", 2),
        ("biologiya", 1),
    ]


def test_facets_cross_filter(world):
    # Sinf tanlansa fanlar shu sinf bo'yicha, sinflar esa o'z filtrini e'tiborsiz qoldiradi.
    body = client_as().get(f"{FACETS_URL}?grade=6").json()
    assert [row["slug"] for row in body["subjects"]] == ["biologiya"]
    assert [row["grade"] for row in body["grades"]] == [6, 9]
    body = client_as().get(f"{FACETS_URL}?subject=algebra").json()
    assert body["grades"] == [{"grade": 9, "count": 2}]
