"""PDF manba: sahifalar rasmga aylanadi, PDF fayl o'quvchiga berilmaydi, muqova (avto/admin)."""

import io

import pypdfium2 as pdfium
import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from PIL import Image

from apps.content.storage import covers_storage
from apps.presentations.models import ConversionStatus, Presentation, Source, Status

from .conftest import client_as


def _pdf(pages: int = 2) -> bytes:
    document = pdfium.PdfDocument.new()
    for _ in range(pages):
        document.new_page(320, 180)
    buffer = io.BytesIO()
    document.save(buffer)
    document.close()
    return buffer.getvalue()


def _png() -> bytes:
    buffer = io.BytesIO()
    Image.new("RGB", (16, 9), "white").save(buffer, "PNG")
    return buffer.getvalue()


def admin_url(pk, tail: str = "") -> str:
    return f"/api/v1/admin/presentations/{pk}/{tail}"


@pytest.fixture
def pdf_deck(decks):
    return decks.deck(status=Status.DRAFT, slides=[], source=Source.PDF)


@pytest.fixture
def editor():
    return client_as("editor")


def upload(client, deck, capture, pages: int = 2):
    with capture(execute=True):
        response = client.post(
            admin_url(deck.pk, "pdf/upload/"),
            {"file": SimpleUploadedFile("deck.pdf", _pdf(pages), "application/pdf")},
            format="multipart",
        )
    assert response.status_code == 200, response.data
    return response


def test_upload_renders_pages_and_auto_cover(pdf_deck, editor, django_capture_on_commit_callbacks):
    response = upload(editor, pdf_deck, django_capture_on_commit_callbacks)
    assert response.data["conversion_status"] == ConversionStatus.QUEUED

    pdf_deck.refresh_from_db()
    assert pdf_deck.conversion_status == ConversionStatus.READY
    assert pdf_deck.conversion_progress == 100
    assert pdf_deck.page_count == 2
    assert len(pdf_deck.page_images) == 2
    storage = covers_storage()
    for item in pdf_deck.page_images:
        assert storage.exists(item["key"])
        assert item["width"] == 1920
    assert pdf_deck.page_cover and storage.exists(pdf_deck.page_cover)

    detail = editor.get(admin_url(pdf_deck.pk)).data
    assert detail["pdf_url"]
    assert detail["cover_url"]
    assert detail["custom_cover"] is False
    assert len(detail["pages"]) == 2


def test_publish_requires_rendered_pages(pdf_deck, editor):
    pdf_deck.pdf_file.name = "presentations/x/file.pdf"
    pdf_deck.page_count = 3
    pdf_deck.conversion_status = ConversionStatus.PROCESSING
    pdf_deck.save()
    response = editor.post(admin_url(pdf_deck.pk, "publish/"))
    assert response.status_code == 409
    assert response.data["code"] == "pdf_not_ready"


def test_public_response_never_exposes_pdf_file(
    pdf_deck, editor, django_capture_on_commit_callbacks
):
    upload(editor, pdf_deck, django_capture_on_commit_callbacks)
    assert editor.post(admin_url(pdf_deck.pk, "publish/")).status_code == 200

    topic = client_as().get(f"/api/v1/topics/{pdf_deck.chapter_id}/presentation/")
    assert topic.status_code == 200
    assert "pdf_url" not in topic.data
    assert "pdf_download" not in topic.data
    assert len(topic.data["pages"]) == 2
    assert topic.data["cover_url"]
    pdf_deck.refresh_from_db()
    assert pdf_deck.pdf_file.name not in str(topic.data)

    card = client_as().get("/api/v1/presentations/").data["results"][0]
    assert card["cover_url"] == topic.data["cover_url"]
    assert "pdf_url" not in card


def test_custom_cover_overrides_and_can_be_removed(
    pdf_deck, editor, django_capture_on_commit_callbacks
):
    upload(editor, pdf_deck, django_capture_on_commit_callbacks)
    auto = editor.get(admin_url(pdf_deck.pk)).data["cover_url"]

    with django_capture_on_commit_callbacks(execute=True):
        response = editor.post(
            admin_url(pdf_deck.pk, "cover/"),
            {"cover": SimpleUploadedFile("c.png", _png(), "image/png")},
            format="multipart",
        )
    assert response.status_code == 200
    assert response.data["custom_cover"] is True
    assert response.data["cover_url"] != auto
    custom_key = Presentation.objects.get(pk=pdf_deck.pk).cover_image

    with django_capture_on_commit_callbacks(execute=True):
        response = editor.delete(admin_url(pdf_deck.pk, "cover/"))
    assert response.status_code == 200
    assert response.data["custom_cover"] is False
    assert response.data["cover_url"] == auto
    assert not covers_storage().exists(custom_key)


def test_cover_rejects_non_image(pdf_deck, editor):
    response = editor.post(
        admin_url(pdf_deck.pk, "cover/"),
        {"cover": SimpleUploadedFile("c.png", b"not an image", "image/png")},
        format="multipart",
    )
    assert response.status_code == 400


def test_cover_permissions(pdf_deck):
    for role in (None, "student", "teacher"):
        response = client_as(role, email=f"{role}-c@example.com").delete(
            admin_url(pdf_deck.pk, "cover/")
        )
        assert response.status_code in (401, 403)


def test_rerender_replaces_old_images(pdf_deck, editor, django_capture_on_commit_callbacks):
    upload(editor, pdf_deck, django_capture_on_commit_callbacks)
    pdf_deck.refresh_from_db()
    old = [item["key"] for item in pdf_deck.page_images] + [pdf_deck.page_cover]

    with django_capture_on_commit_callbacks(execute=True):
        response = editor.post(admin_url(pdf_deck.pk, "pdf/render/"))
    assert response.status_code == 200

    pdf_deck.refresh_from_db()
    assert pdf_deck.conversion_status == ConversionStatus.READY
    new = [item["key"] for item in pdf_deck.page_images]
    assert len(new) == 2 and not set(new) & set(old)
    assert not any(covers_storage().exists(key) for key in old)


def test_rerender_while_busy_rejected(pdf_deck, editor):
    pdf_deck.pdf_file.name = "presentations/x/file.pdf"
    pdf_deck.conversion_status = ConversionStatus.PROCESSING
    pdf_deck.save()
    response = editor.post(admin_url(pdf_deck.pk, "pdf/render/"))
    assert response.status_code == 409
    assert response.data["code"] == "render_in_progress"


def test_broken_pdf_marks_failed(pdf_deck, editor, django_capture_on_commit_callbacks):
    upload(editor, pdf_deck, django_capture_on_commit_callbacks)
    pdf_deck.refresh_from_db()
    with covers_storage().open(pdf_deck.pdf_file.name, "wb") as handle:
        handle.write(b"%PDF-1.7 broken")

    with django_capture_on_commit_callbacks(execute=True):
        editor.post(admin_url(pdf_deck.pk, "pdf/render/"))
    pdf_deck.refresh_from_db()
    assert pdf_deck.conversion_status == ConversionStatus.FAILED
    assert pdf_deck.conversion_error == "invalid_pdf"
    # Oldingi rasmlar saqlanib qoladi (nashr qilingan taqdimot ko'rinishda davom etadi).
    assert len(pdf_deck.page_images) == 2


def test_delete_removes_page_images(pdf_deck, django_capture_on_commit_callbacks):
    admin = client_as("admin")
    upload(admin, pdf_deck, django_capture_on_commit_callbacks)
    pdf_deck.refresh_from_db()
    keys = [item["key"] for item in pdf_deck.page_images] + [pdf_deck.page_cover]

    with django_capture_on_commit_callbacks(execute=True):
        assert admin.delete(admin_url(pdf_deck.pk)).status_code == 204
    assert not any(covers_storage().exists(key) for key in keys)


def _legacy_pdf_deck(decks, status=Status.PUBLISHED, **over):
    """Rasmlashdan oldin yuklangan taqdimot: fayl bor, rasmlar va holat yo'q."""
    from django.core.files.base import ContentFile

    deck = decks.deck(status=status, slides=[], source=Source.PDF, **over)
    key = covers_storage().save(f"presentations/{deck.pk}/legacy.pdf", ContentFile(_pdf(3)))
    deck.pdf_file.name = key
    deck.page_count = 3
    deck.save()
    return deck


def test_public_open_queues_rendering_for_legacy_deck(decks, django_capture_on_commit_callbacks):
    deck = _legacy_pdf_deck(decks)
    with django_capture_on_commit_callbacks(execute=True):
        response = client_as().get(f"/api/v1/topics/{deck.chapter_id}/presentation/")
    assert response.status_code == 200
    # Shu javobda hali rasm yo'q — natija keshlanmaydi, pleer qayta so'raydi.
    assert response.data["pages"] == []
    assert response["Cache-Control"] == "private, no-store"

    deck.refresh_from_db()
    assert deck.conversion_status == ConversionStatus.READY
    again = client_as().get(f"/api/v1/topics/{deck.chapter_id}/presentation/")
    assert len(again.data["pages"]) == 3
    assert again["Cache-Control"] == "public, max-age=60"


def test_public_open_does_not_retry_failed_render(decks):
    deck = _legacy_pdf_deck(decks, conversion_status=ConversionStatus.FAILED)
    client_as().get(f"/api/v1/topics/{deck.chapter_id}/presentation/")
    deck.refresh_from_db()
    assert deck.conversion_status == ConversionStatus.FAILED


def test_render_command_renders_missing(decks, django_capture_on_commit_callbacks):
    from django.core.management import call_command

    deck = _legacy_pdf_deck(decks)
    with django_capture_on_commit_callbacks(execute=True):
        call_command("render_presentation_pages")
    deck.refresh_from_db()
    assert deck.conversion_status == ConversionStatus.READY
    assert len(deck.page_images) == 3
