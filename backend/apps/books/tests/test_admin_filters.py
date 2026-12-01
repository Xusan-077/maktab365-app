"""Admin ro'yxatlari filtrlari: Kutubxona (`admin/books/`) va darsliklar (`admin/pdf-books/`)."""

import pytest

from apps.content.tests.conftest import catalog  # noqa: F401
from apps.content.tests.test_admin_api import client_as

from .test_books import make_book

pytestmark = pytest.mark.django_db

ADMIN = "/api/v1/admin"


def titles(response) -> set[str]:
    assert response.status_code == 200
    return {row["title"] for row in response.json()["results"]}


def test_books_filter_by_grade():
    make_book(title="Yetti", grade_level=7)
    make_book(title="To'qqiz", grade_level=9)
    api = client_as("editor")
    assert titles(api.get(f"{ADMIN}/books/?grade=7")) == {"Yetti"}
    assert titles(api.get(f"{ADMIN}/books/?grade=99")) == {"Yetti", "To'qqiz"}
    assert titles(api.get(f"{ADMIN}/books/?grade=x")) == {"Yetti", "To'qqiz"}


def test_books_filter_by_language():
    make_book(title="Rus", language="ru")
    make_book(title="O'zbek", language="uz")
    api = client_as("editor")
    assert titles(api.get(f"{ADMIN}/books/?language=ru")) == {"Rus"}
    assert titles(api.get(f"{ADMIN}/books/?language=xx")) == {"Rus", "O'zbek"}


def test_pdf_books_filter_by_language(catalog):  # noqa: F811
    subject = catalog.subject("algebra")
    catalog.pdf_book(subject, title={"uz": "Uz kitob"}, language="uz")
    catalog.pdf_book(subject, title={"uz": "En kitob"}, language="en")
    rows = client_as("editor").get(f"{ADMIN}/pdf-books/?language=en").json()["results"]
    assert [row["title"]["uz"] for row in rows] == ["En kitob"]


def test_admin_library_endpoint_removed():
    assert client_as("editor").get(f"{ADMIN}/library/").status_code == 404
