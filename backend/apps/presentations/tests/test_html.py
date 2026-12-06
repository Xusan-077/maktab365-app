"""HTML manba: yuklash, tekshiruv, nashr, ochiq javob va fayllarni tozalash."""

import io

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from PIL import Image

from apps.content.storage import covers_storage
from apps.presentations.models import Presentation, Source, Status

from .conftest import client_as

HTML = (
    b"<!DOCTYPE html><html><head><title>t</title></head><body>"
    b'<section class="slide on">1</section><section class="slide">2</section>'
    b"<section class='slide'>3</section></body></html>"
)


def _png() -> bytes:
    buffer = io.BytesIO()
    Image.new("RGB", (4, 4), "white").save(buffer, "PNG")
    return buffer.getvalue()


PNG = _png()


def html_file(data: bytes = HTML, name: str = "deck.html") -> SimpleUploadedFile:
    return SimpleUploadedFile(name, data, content_type="text/html")


def upload_url(pk) -> str:
    return f"/api/v1/admin/presentations/{pk}/html/"


@pytest.fixture
def html_deck(decks):
    return decks.deck(status=Status.DRAFT, slides=[], source=Source.HTML)


def test_create_html_draft_without_slides(decks):
    chapter = decks.chapter()
    editor = client_as("editor")
    response = editor.post(
        "/api/v1/admin/presentations/",
        {"chapter_id": str(chapter.pk), "title": "Oqsillar", "source": "html"},
        format="json",
    )
    assert response.status_code == 201
    assert response.data["source"] == "html"
    assert response.data["html_url"] is None


def test_upload_html_counts_slides_and_publishes(html_deck):
    editor = client_as("editor")
    response = editor.post(
        upload_url(html_deck.pk),
        {"file": html_file(), "cover": SimpleUploadedFile("c.png", PNG, "image/png")},
        format="multipart",
    )
    assert response.status_code == 200, response.data
    assert response.data["slide_count"] == 3
    assert response.data["html_size"] == len(HTML)
    assert response.data["html_url"].endswith(".html")
    assert response.data["cover_url"].endswith(".png")

    html_deck.refresh_from_db()
    assert covers_storage().exists(html_deck.html_file)
    assert editor.post(f"/api/v1/admin/presentations/{html_deck.pk}/publish/").status_code == 200


def test_publish_without_html_is_rejected(html_deck):
    response = client_as("editor").post(f"/api/v1/admin/presentations/{html_deck.pk}/publish/")
    assert response.status_code == 409
    assert response.data["code"] == "html_missing"


@pytest.mark.parametrize(
    ("data", "status", "code"),
    [
        (b"<html><body>no doctype</body></html>", 415, "unsupported_type"),
        (b"\xff\xfe\x00bad", 415, "unsupported_type"),
        (b"<!doctype html><html><body>bo'sh</body></html>", 400, "validation_error"),
        (b"", 400, None),
    ],
)
def test_invalid_html_rejected(html_deck, data, status, code):
    response = client_as("editor").post(
        upload_url(html_deck.pk), {"file": html_file(data)}, format="multipart"
    )
    assert response.status_code == status
    if code:
        assert response.data["code"] == code


@override_settings(PRESENTATION_HTML_MAX_BYTES=50)
def test_html_too_large(html_deck):
    response = client_as("editor").post(
        upload_url(html_deck.pk), {"file": html_file()}, format="multipart"
    )
    assert response.status_code == 413
    assert response.data["code"] == "file_too_large"


def test_upload_only_for_html_source(decks):
    deck = decks.deck()
    response = client_as("editor").post(
        upload_url(deck.pk), {"file": html_file()}, format="multipart"
    )
    assert response.status_code == 409
    assert response.data["code"] == "not_html_source"


@pytest.mark.parametrize(("role", "allowed"), [(None, False), ("student", False), ("editor", True)])
def test_upload_permissions(html_deck, role, allowed):
    response = client_as(role).post(
        upload_url(html_deck.pk), {"file": html_file()}, format="multipart"
    )
    assert (response.status_code == 200) is allowed


def test_reupload_replaces_old_file(html_deck, django_capture_on_commit_callbacks):
    editor = client_as("editor")
    with django_capture_on_commit_callbacks(execute=True):
        editor.post(upload_url(html_deck.pk), {"file": html_file()}, format="multipart")
    html_deck.refresh_from_db()
    first = html_deck.html_file
    with django_capture_on_commit_callbacks(execute=True):
        editor.post(upload_url(html_deck.pk), {"file": html_file()}, format="multipart")
    html_deck.refresh_from_db()
    assert html_deck.html_file != first
    assert not covers_storage().exists(first)
    assert covers_storage().exists(html_deck.html_file)


def test_delete_removes_files(html_deck, django_capture_on_commit_callbacks):
    editor = client_as("editor")
    editor.post(upload_url(html_deck.pk), {"file": html_file()}, format="multipart")
    html_deck.refresh_from_db()
    key = html_deck.html_file
    with django_capture_on_commit_callbacks(execute=True):
        response = client_as("admin", "a@example.com").delete(
            f"/api/v1/admin/presentations/{html_deck.pk}/"
        )
    assert response.status_code == 204
    assert not Presentation.objects.filter(pk=html_deck.pk).exists()
    assert not covers_storage().exists(key)


def test_public_topic_and_catalog_expose_html(html_deck):
    editor = client_as("editor")
    editor.post(
        upload_url(html_deck.pk),
        {"file": html_file(), "cover": SimpleUploadedFile("c.png", PNG, "image/png")},
        format="multipart",
    )
    editor.post(f"/api/v1/admin/presentations/{html_deck.pk}/publish/")

    topic = client_as().get(f"/api/v1/topics/{html_deck.chapter_id}/presentation/")
    assert topic.status_code == 200
    assert topic.data["source"] == "html"
    assert topic.data["slide_count"] == 3
    assert topic.data["html_url"]

    catalog = client_as().get("/api/v1/presentations/")
    card = catalog.data["results"][0]
    assert card["source"] == "html"
    assert card["cover_url"]
    assert card["slide_count"] == 3


def test_progress_accepts_html_slide_numbers(html_deck):
    editor = client_as("editor")
    editor.post(upload_url(html_deck.pk), {"file": html_file()}, format="multipart")
    editor.post(f"/api/v1/admin/presentations/{html_deck.pk}/publish/")
    student = client_as("student")
    response = student.put(
        f"/api/v1/me/presentation-progress/{html_deck.pk}/",
        {"last_slide": 9, "completed_slides": ["1", "2", "7"]},
        format="json",
    )
    assert response.status_code == 200
    assert response.data["last_slide"] == 2
    assert response.data["completed_slides"] == ["1", "2"]


def test_bom_prefixed_html_accepted(html_deck):
    data = io.BytesIO(b"\xef\xbb\xbf  \n" + HTML).getvalue()
    response = client_as("editor").post(
        upload_url(html_deck.pk), {"file": html_file(data)}, format="multipart"
    )
    assert response.status_code == 200
