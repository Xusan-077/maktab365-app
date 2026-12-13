import pytest
from django.core.files.base import ContentFile
from django.core.files.storage import default_storage
from django.core.management import call_command

from apps.content import first_page_cover
from apps.content.models import CoverMode
from apps.content.storage import covers_storage

from .test_pdf_books import make_pdf


@pytest.fixture(autouse=True)
def local_storage(settings, tmp_path):
    settings.AWS_STORAGE_BUCKET_NAME = ""
    settings.MEDIA_ROOT = tmp_path


def book_with_pdf(catalog, **over):
    key = default_storage.save("pdf-books/a.pdf", ContentFile(make_pdf()))
    return catalog.pdf_book(catalog.subject(), file=key, **over)


def test_auto_book_gets_first_page_cover(catalog):
    book = book_with_pdf(catalog)

    assert first_page_cover.apply(book.pk) is True

    book.refresh_from_db()
    assert book.cover_mode == CoverMode.FIRST_PAGE
    assert covers_storage().exists(book.cover.name)
    assert book.cover_small and book.cover_large


def test_chosen_cover_is_kept(catalog):
    book = book_with_pdf(catalog, cover_mode=CoverMode.CUSTOM, cover="covers/own.png")

    assert first_page_cover.apply(book.pk) is False

    book.refresh_from_db()
    assert book.cover_mode == CoverMode.CUSTOM and book.cover.name == "covers/own.png"


def test_unreadable_pdf_keeps_generated_cover(catalog):
    key = default_storage.save("pdf-books/bad.pdf", ContentFile(b"%PDF-broken"))
    book = catalog.pdf_book(catalog.subject(), file=key)

    assert first_page_cover.apply(book.pk) is False

    book.refresh_from_db()
    assert book.cover_mode == CoverMode.AUTO and not book.cover


def test_command_fills_existing_books(catalog):
    book = book_with_pdf(catalog)

    call_command("first_page_covers")

    book.refresh_from_db()
    assert book.cover_mode == CoverMode.FIRST_PAGE
