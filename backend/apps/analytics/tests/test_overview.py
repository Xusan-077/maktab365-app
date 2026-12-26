"""Admin bosh sahifasi (`GET admin/dashboard/overview/`)."""

import pytest
from rest_framework.test import APIClient

from apps.analytics import services
from apps.analytics.models import BookDailyStat
from apps.content.tests.test_admin_api import client_as

URL = "/api/v1/admin/dashboard/overview/"


@pytest.mark.parametrize(("role", "expected"), [("anon", 401), ("student", 403), ("editor", 200)])
def test_permissions(catalog, role, expected):
    client = APIClient() if role == "anon" else client_as(role)
    assert client.get(URL).status_code == expected


def test_activity_content_and_subjects(catalog):
    algebra = catalog.subject("algebra")
    book = catalog.pdf_book(algebra)
    catalog.pdf_book(algebra, status="draft", file="")
    services.record_open(book.pk)
    services.record_open(book.pk)
    BookDailyStat.objects.filter(book=book).update(downloads=1)

    data = client_as("editor").get(URL, {"days": 7}).json()

    assert data["days"] == 7 and len(data["daily"]) == 7
    assert data["daily"][-1]["book_opens"] == 2 and data["daily"][-1]["downloads"] == 1
    assert data["period"]["book_opens"] == 2 and data["previous"]["book_opens"] == 0
    # client_as editor yaratdi — kamida bitta ro'yxatdan o'tish bugun.
    assert data["period"]["signups"] >= 1 and data["totals"]["users"] >= 1
    textbooks = next(row for row in data["content"] if row["key"] == "textbooks")
    assert textbooks["total"] == 2
    assert textbooks["ready"] + textbooks["problems"] == 1 and textbooks["draft"] == 1
    assert [row["slug"] for row in data["subjects"]] == ["algebra"]
    assert data["subjects"][0]["book_opens"] == 2


def test_invalid_period_falls_back(catalog):
    assert client_as("editor").get(URL, {"days": 3}).json()["days"] == 30
