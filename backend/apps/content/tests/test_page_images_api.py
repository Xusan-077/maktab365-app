"""Bet rasmlari API'si: ochiq `page_images` va admin qayta aylantirish."""

import pytest
from django.core.files.base import ContentFile
from django.core.files.storage import default_storage
from rest_framework.test import APIClient

from apps.content import page_images
from apps.content.models import PdfBook

from .test_admin_api import client_as
from .test_page_render import text_pdf
from .test_pdf_books import BASE

PUBLIC = "/api/v1/pdf-books"


@pytest.fixture(autouse=True)
def local_storage(settings, tmp_path):
    settings.MEDIA_ROOT = tmp_path


@pytest.fixture
def book(catalog):
    key = default_storage.save("pdf-books/a.pdf", ContentFile(text_pdf(pages=2)))
    return catalog.pdf_book(catalog.subject("algebra"), 9, file=key, pages=2)


def render(book) -> None:
    version = page_images.start(book)
    page_images.run_batch(book.pk, version)


def fresh(book) -> PdfBook:
    return PdfBook.objects.get(pk=book.pk)


def test_detail_has_page_images_when_done(book, django_capture_on_commit_callbacks):
    with django_capture_on_commit_callbacks(execute=True):
        assert APIClient().get(f"{PUBLIC}/{book.pk}/").json()["page_images"] is None
        render(book)

    info = APIClient().get(f"{PUBLIC}/{book.pk}/").json()["page_images"]

    assert info["base_url"].endswith(f"pages/{book.pk}/{fresh(book).pages_version}/")
    assert info["aspects"] == [1.3333, 1.3333]


def test_admin_render_pages_queues_new_version(book, django_capture_on_commit_callbacks):
    render(book)
    old = fresh(book).pages_version

    with django_capture_on_commit_callbacks(execute=True):
        response = client_as("editor").post(f"{BASE}/{book.pk}/render-pages/")

    assert response.status_code == 202
    assert response.data["pages_status"] == "queued"
    assert fresh(book).pages_status == "done"
    assert fresh(book).pages_version != old


def test_admin_render_pages_rejects_closed_book(book):
    PdfBook.objects.filter(pk=book.pk).update(allow_download=False)

    response = client_as("editor").post(f"{BASE}/{book.pk}/render-pages/")

    assert response.status_code == 409
    assert response.data["code"] == "pages_not_eligible"


def test_render_all_is_admin_only_and_skips_done(book, catalog, django_capture_on_commit_callbacks):
    closed = catalog.pdf_book(catalog.subject("fizika"), 9, allow_download=False)

    assert client_as("editor").post(f"{BASE}/render-pages-all/").status_code == 403
    admin = client_as("admin")
    with django_capture_on_commit_callbacks(execute=True):
        first = admin.post(f"{BASE}/render-pages-all/")

    assert (first.status_code, first.data) == (202, {"queued": 1})
    assert fresh(book).pages_status == "done"
    assert fresh(closed).pages_status == "none"
    assert admin.post(f"{BASE}/render-pages-all/").data == {"queued": 0}


def test_reopening_download_queues_render(book, django_capture_on_commit_callbacks):
    PdfBook.objects.filter(pk=book.pk).update(allow_download=False)

    with django_capture_on_commit_callbacks(execute=True):
        response = client_as("admin").patch(
            f"{BASE}/{book.pk}/", {"allow_download": True}, format="json"
        )

    assert response.status_code == 200
    assert fresh(book).pages_status == "done"
