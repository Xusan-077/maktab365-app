"""Darslikning nashr yili (`published_year`) va turi (`kind`: kitob | daftar)."""

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from .test_pdf_books import BASE, PUBLIC, create_book, upload


@pytest.fixture(autouse=True)
def local_storage(settings, tmp_path):
    settings.AWS_STORAGE_BUCKET_NAME = ""
    settings.MEDIA_ROOT = tmp_path


@pytest.fixture
def admin(db):
    from .test_admin_api import client_as

    return client_as("admin")


@pytest.fixture
def anon():
    return APIClient()


@pytest.fixture
def algebra(catalog):
    return catalog.subject("algebra")


def test_new_book_defaults_to_book_without_year(admin, algebra):
    book = create_book(admin)
    assert book["kind"] == "book"
    assert book["published_year"] is None


def test_admin_sets_year_and_kind(admin, algebra):
    book = create_book(admin, published_year=2021, kind="notebook")
    assert book["published_year"] == 2021 and book["kind"] == "notebook"

    resp = admin.patch(f"{BASE}/{book['id']}/", {"published_year": None, "kind": "book"}, "json")
    assert resp.status_code == 200, resp.json()
    assert resp.json()["published_year"] is None and resp.json()["kind"] == "book"


@pytest.mark.parametrize("year", [1989, timezone.now().year + 2])
def test_year_out_of_range_is_rejected(admin, algebra, year):
    resp = admin.post(
        f"{BASE}/",
        {"title": {"uz": "A"}, "grade": 9, "subject": "algebra", "published_year": year},
        "json",
    )
    assert resp.status_code == 400
    assert "published_year" in resp.json()["details"]


def test_unknown_kind_is_rejected(admin, algebra):
    resp = admin.post(
        f"{BASE}/",
        {"title": {"uz": "A"}, "grade": 9, "subject": "algebra", "kind": "magazine"},
        "json",
    )
    assert resp.status_code == 400 and "kind" in resp.json()["details"]


def test_public_list_and_detail_show_year_and_kind(catalog, anon):
    subject = catalog.subject("algebra")
    book = catalog.pdf_book(subject, 9, published_year=2020, kind="notebook")
    item = anon.get(f"{PUBLIC}/").json()["results"][0]
    assert item["published_year"] == 2020 and item["kind"] == "notebook"
    detail = anon.get(f"{PUBLIC}/{book.pk}/").json()
    assert detail["published_year"] == 2020 and detail["kind"] == "notebook"


def test_public_list_filters_by_kind(catalog, anon):
    subject = catalog.subject("algebra")
    textbook = catalog.pdf_book(subject, 9)
    workbook = catalog.pdf_book(subject, 9, kind="notebook")

    def ids(**params):
        return {item["id"] for item in anon.get(f"{PUBLIC}/", params).json()["results"]}

    assert ids(kind="book") == {str(textbook.pk)}
    assert ids(kind="notebook") == {str(workbook.pk)}
    assert ids() == {str(textbook.pk), str(workbook.pk)}
    assert anon.get(f"{PUBLIC}/", {"kind": "magazine"}).status_code == 400


def test_admin_list_filters_by_kind(admin, algebra):
    create_book(admin)
    workbook = create_book(admin, kind="notebook")
    results = admin.get(f"{BASE}/", {"kind": "notebook"}).json()["results"]
    assert [item["id"] for item in results] == [workbook["id"]]


def test_duplicate_keeps_year_and_kind(admin, algebra):
    book = create_book(admin, published_year=2019, kind="notebook")
    assert upload(admin, book["id"]).status_code == 200
    copy = admin.post(f"{BASE}/{book['id']}/duplicate/").json()
    assert copy["published_year"] == 2019 and copy["kind"] == "notebook"
