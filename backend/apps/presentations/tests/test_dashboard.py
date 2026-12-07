"""Admin «Taqdimotlar → Analitika», anonim ochilish sanagichi va yuklab olish havolasi."""

import pytest

from apps.analytics.services import local_today
from apps.presentations.models import (
    Presentation,
    PresentationDailyStat,
    RenderStatus,
    Source,
    Status,
)

from .conftest import client_as

DASHBOARD = "/api/v1/admin/presentations/dashboard/"


def stats(pk) -> str:
    return f"/api/v1/presentations/{pk}/stats/"


def opens(deck) -> int:
    row = PresentationDailyStat.objects.filter(presentation=deck).first()
    return row.opens if row else 0


@pytest.mark.django_db
def test_open_event_counts_only_public_presentations(decks):
    public = decks.deck()
    draft = decks.deck(status=Status.DRAFT)
    hidden_book = decks.deck(chapter=decks.chapter(status="draft"))
    guest = client_as()

    for _ in range(2):
        assert guest.post(stats(public.pk), {"kind": "open"}, format="json").status_code == 204
    for deck in (draft, hidden_book):
        assert guest.post(stats(deck.pk), {"kind": "open"}, format="json").status_code == 204
    assert guest.post(stats(public.pk), {"kind": "page"}, format="json").status_code == 400

    assert opens(public) == 2
    assert opens(draft) == opens(hidden_book) == 0


@pytest.mark.django_db
def test_dashboard_requires_staff(decks):
    assert client_as().get(DASHBOARD).status_code == 401
    assert client_as("student").get(DASHBOARD).status_code == 403
    assert client_as("editor").get(DASHBOARD).status_code == 200


@pytest.mark.django_db
def test_dashboard_totals_top_attention_and_coverage(decks):
    chapter = decks.chapter(title="1-mavzu")
    book = chapter.book
    second = type(chapter).objects.create(book=book, title="2-mavzu", page=5)
    type(chapter).objects.create(book=book, title="3-mavzu", page=9)
    popular = decks.deck(chapter=chapter)
    draft = decks.deck(chapter=second, status=Status.DRAFT)
    broken = Presentation.objects.create(
        title="PDF",
        topic="Erkin mavzu",
        slug="free-pdf",
        grade=5,
        subject_slug="algebra",
        source=Source.PDF,
        status=Status.PUBLISHED,
        render_status=RenderStatus.NONE,
    )
    PresentationDailyStat.objects.create(presentation=popular, day=local_today(), opens=7)

    data = client_as("editor").get(f"{DASHBOARD}?days=7").json()

    assert data["days"] == 7
    assert len(data["daily"]) == 7
    assert data["daily"][-1] == {"day": local_today().isoformat(), "opens": 7}
    totals = data["totals"]
    assert totals["presentations"] == 3
    assert totals["published"] == 2
    assert totals["draft"] == 1
    assert totals["visible"] == 1  # fayli yo'q PDF saytda ko'rinmaydi
    assert totals["textbook"] == 2 and totals["free"] == 1
    assert totals["problems"] == 1
    assert totals["opens"] == 7 and totals["opened_presentations"] == 1
    assert totals["never_opened"] == 0

    assert [row["id"] for row in data["top"]] == [str(popular.pk)]
    assert data["top"][0]["opens"] == 7
    assert {row["id"]: row["problem"] for row in data["attention"]} == {
        str(draft.pk): "draft",
        str(broken.pk): "no_file",
    }
    assert {row["grade"]: row["presentations"] for row in data["by_grade"]}[5] == 1
    assert sum(row["presentations"] for row in data["by_source"]) == 3

    (grade,) = data["coverage"]
    assert grade["grade"] == book.grade
    (row,) = grade["books"]
    assert (row["chapters"], row["covered"], row["published"]) == (3, 2, 1)


@pytest.mark.django_db
def test_dashboard_invalid_period_falls_back(decks):
    assert client_as("editor").get(f"{DASHBOARD}?days=5").json()["days"] == 30


@pytest.mark.django_db
def test_download_link(decks):
    deck = decks.deck(source=Source.PDF, topic="Okean/dengiz")
    url = f"/api/v1/admin/presentations/{deck.pk}/download/"
    editor = client_as("editor")

    assert editor.get(f"{url}?kind=pdf").json()["code"] == "file_missing"
    Presentation.objects.filter(pk=deck.pk).update(
        pdf_file="presentations/x/a.pdf", page_count=3, pptx_file="presentations/x/a.pptx"
    )
    body = editor.get(f"{url}?kind=pdf").json()
    assert body["filename"] == "Okean dengiz - 9-sinf - Darslik365.pdf"
    assert body["url"].endswith("presentations/x/a.pdf")
    assert editor.get(f"{url}?kind=pptx").json()["filename"].endswith(".pptx")
    assert client_as("student").get(f"{url}?kind=pdf").status_code == 403
