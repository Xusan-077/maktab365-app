"""Admin «Kitoblar → Analitika» (`GET admin/stats/dashboard/`)."""

import pytest
from rest_framework.test import APIClient

from apps.analytics import services
from apps.analytics.models import BookDailyStat
from apps.content.models import PdfBookChapter
from apps.content.tests.test_admin_api import client_as

URL = "/api/v1/admin/stats/dashboard/"


@pytest.mark.parametrize(
    ("role", "expected"), [("anon", 401), ("student", 403), ("editor", 200), ("admin", 200)]
)
def test_permissions(catalog, role, expected):
    client = APIClient() if role == "anon" else client_as(role)
    assert client.get(URL).status_code == expected


def test_totals_top_attention_and_coverage(catalog):
    algebra = catalog.subject("algebra", grades=[9])
    catalog.subject("fizika", grades=[9])
    good = catalog.pdf_book(algebra, pages=50, description="Tavsif")
    PdfBookChapter.objects.create(book=good, title="1-mavzu", page=1)
    draft = catalog.pdf_book(algebra, status="draft", file="")
    for _ in range(3):
        services.record_open(good.pk)
    BookDailyStat.objects.filter(book=good).update(downloads=1)
    services.record_page(good.pk, 7)

    data = client_as("editor").get(URL, {"days": 7}).json()

    assert data["days"] == 7 and len(data["daily"]) == 7
    assert data["daily"][-1]["opens"] == 3 and data["daily"][-1]["downloads"] == 1
    totals = data["totals"]
    assert (totals["textbooks"], totals["published"], totals["draft"]) == (2, 1, 1)
    assert totals["opens"] == 3 and totals["downloads"] == 1 and totals["page_views"] == 1
    assert totals["pages"] == 50 and totals["problems"] == 1 and totals["never_opened"] == 0

    (top,) = data["top_books"]
    assert top["id"] == str(good.pk) and top["opens"] == 3
    assert data["top_pages"][0]["page"] == 7
    (attention,) = data["attention"]
    assert attention["id"] == str(draft.pk)
    assert attention["problems"][:2] == ["no_file", "draft"]

    grade9 = next(row for row in data["coverage"] if row["grade"] == 9)
    assert (grade9["expected"], grade9["covered"]) == (2, 1)
    assert {row["slug"]: row["published"] for row in grade9["subjects"]} == {
        "algebra": 1,
        "fizika": 0,
    }
    assert {row["grade"]: row["books"] for row in data["by_grade"]}[9] == 2


def test_invalid_period_falls_back(catalog):
    assert client_as("editor").get(URL, {"days": 5}).json()["days"] == 30
