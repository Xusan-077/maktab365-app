"""PDF manba: fayl to'g'ridan-to'g'ri ko'rsatiladi (pdf.js), server rasm chizmaydi; muqova
(admin brauzeri chizgan avtomatik yoki admin yuklagan)."""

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


def set_page_cover(client, deck, capture):
    with capture(execute=True):
        response = client.post(
            admin_url(deck.pk, "page-cover/"),
            {"cover": SimpleUploadedFile("p1.webp", _webp(), "image/webp")},
            format="multipart",
        )
    assert response.status_code == 200, response.data
    return response.data


def _webp() -> bytes:
    buffer = io.BytesIO()
    Image.new("RGB", (32, 18), "white").save(buffer, "WEBP")
    return buffer.getvalue()


def test_upload_stores_pdf_without_rendering(pdf_deck, editor, django_capture_on_commit_callbacks):
    response = upload(editor, pdf_deck, django_capture_on_commit_callbacks, pages=3)
    assert response.data["pdf_url"]
    assert response.data["slide_count"] == 3
    assert response.data["page_cover"] is False
    assert "pages" not in response.data
    assert "conversion_status" not in response.data

    pdf_deck.refresh_from_db()
    assert pdf_deck.page_count == 3
    # Server hech narsa chizmaydi: rasm ham, holat ham yo'q.
    assert pdf_deck.page_images == []
    assert pdf_deck.page_cover == ""
    assert pdf_deck.conversion_status == ConversionStatus.NONE
    assert not covers_storage().listdir(f"presentations/{pdf_deck.pk}")[0]


def test_publish_needs_only_uploaded_pdf(pdf_deck, editor, django_capture_on_commit_callbacks):
    missing = editor.post(admin_url(pdf_deck.pk, "publish/"))
    assert missing.status_code == 409
    assert missing.data["code"] == "pdf_missing"

    upload(editor, pdf_deck, django_capture_on_commit_callbacks)
    assert editor.post(admin_url(pdf_deck.pk, "publish/")).status_code == 200


def test_public_response_gives_pdf_url_and_page_count(
    pdf_deck, editor, django_capture_on_commit_callbacks
):
    upload(editor, pdf_deck, django_capture_on_commit_callbacks)
    set_page_cover(editor, pdf_deck, django_capture_on_commit_callbacks)
    assert editor.post(admin_url(pdf_deck.pk, "publish/")).status_code == 200

    topic = client_as().get(f"/api/v1/topics/{pdf_deck.chapter_id}/presentation/")
    assert topic.status_code == 200
    pdf_deck.refresh_from_db()
    assert topic.data["pdf_url"].endswith(pdf_deck.pdf_file.name)
    assert topic.data["slide_count"] == 2
    assert "pages" not in topic.data
    assert topic.data["cover_url"]
    # Nashr qilingan taqdimot darrov keshlanadi (tayyorlanish holati yo'q).
    assert topic["Cache-Control"] == "public, max-age=60"

    card = client_as().get("/api/v1/presentations/").data["results"][0]
    assert card["cover_url"] == topic.data["cover_url"]
    assert "pdf_url" not in card


def test_legacy_deck_without_images_opens_immediately(decks):
    """Rasmi hech chizilmagan eski taqdimot: ochilganda hech narsa navbatga qo'yilmaydi."""
    from django.core.files.base import ContentFile

    deck = decks.deck(status=Status.PUBLISHED, slides=[], source=Source.PDF)
    deck.pdf_file.name = covers_storage().save(
        f"presentations/{deck.pk}/legacy.pdf", ContentFile(_pdf(3))
    )
    deck.page_count = 3
    deck.save()

    response = client_as().get(f"/api/v1/topics/{deck.chapter_id}/presentation/")
    assert response.status_code == 200
    assert response.data["pdf_url"]
    assert response.data["slide_count"] == 3
    deck.refresh_from_db()
    assert deck.conversion_status == ConversionStatus.NONE


def test_page_cover_upload_and_replace_pdf_clears_it(
    pdf_deck, editor, django_capture_on_commit_callbacks
):
    upload(editor, pdf_deck, django_capture_on_commit_callbacks)
    data = set_page_cover(editor, pdf_deck, django_capture_on_commit_callbacks)
    assert data["page_cover"] is True
    assert data["custom_cover"] is False
    pdf_deck.refresh_from_db()
    old_cover = pdf_deck.page_cover
    assert covers_storage().exists(old_cover)

    # Yangi PDF: eski avtomatik muqova mos emas — o'chadi, admin sahifasi yangisini chizadi.
    replaced = upload(editor, pdf_deck, django_capture_on_commit_callbacks, pages=4)
    assert replaced.data["page_cover"] is False
    assert replaced.data["cover_url"] is None
    assert not covers_storage().exists(old_cover)


def test_replace_pdf_drops_legacy_page_images(pdf_deck, editor, django_capture_on_commit_callbacks):
    from django.core.files.base import ContentFile

    upload(editor, pdf_deck, django_capture_on_commit_callbacks)
    legacy = covers_storage().save(
        f"presentations/{pdf_deck.pk}/pages-old/001.webp", ContentFile(_webp())
    )
    Presentation.objects.filter(pk=pdf_deck.pk).update(
        page_images=[{"key": legacy, "width": 32, "height": 18}]
    )
    upload(editor, pdf_deck, django_capture_on_commit_callbacks)
    pdf_deck.refresh_from_db()
    assert pdf_deck.page_images == []
    assert not covers_storage().exists(legacy)


def test_page_cover_requires_pdf(pdf_deck, editor, decks):
    response = editor.post(
        admin_url(pdf_deck.pk, "page-cover/"),
        {"cover": SimpleUploadedFile("p1.webp", _webp(), "image/webp")},
        format="multipart",
    )
    assert response.status_code == 409
    assert response.data["code"] == "pdf_missing"

    template = decks.deck(status=Status.DRAFT)
    response = editor.post(
        admin_url(template.pk, "page-cover/"),
        {"cover": SimpleUploadedFile("p1.webp", _webp(), "image/webp")},
        format="multipart",
    )
    assert response.status_code == 409
    assert response.data["code"] == "not_pdf_source"


def test_page_cover_permissions(pdf_deck):
    for role in (None, "student", "teacher"):
        response = client_as(role, email=f"{role}-pc@example.com").post(
            admin_url(pdf_deck.pk, "page-cover/"),
            {"cover": SimpleUploadedFile("p1.webp", _webp(), "image/webp")},
            format="multipart",
        )
        assert response.status_code in (401, 403)


def test_render_endpoint_removed(pdf_deck, editor):
    assert editor.post(admin_url(pdf_deck.pk, "pdf/render/")).status_code == 404


def test_custom_cover_overrides_and_can_be_removed(
    pdf_deck, editor, django_capture_on_commit_callbacks
):
    upload(editor, pdf_deck, django_capture_on_commit_callbacks)
    auto = set_page_cover(editor, pdf_deck, django_capture_on_commit_callbacks)["cover_url"]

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


def test_delete_removes_files(pdf_deck, django_capture_on_commit_callbacks):
    admin = client_as("admin")
    upload(admin, pdf_deck, django_capture_on_commit_callbacks)
    set_page_cover(admin, pdf_deck, django_capture_on_commit_callbacks)
    pdf_deck.refresh_from_db()
    keys = [pdf_deck.pdf_file.name, pdf_deck.page_cover]

    with django_capture_on_commit_callbacks(execute=True):
        assert admin.delete(admin_url(pdf_deck.pk)).status_code == 204
    assert not any(covers_storage().exists(key) for key in keys)


def _stored(deck) -> bytes:
    with covers_storage().open(deck.pdf_file.name, "rb") as handle:
        return handle.read()


def test_upload_optimizes_pdf_for_range_loading(
    pdf_deck, editor, django_capture_on_commit_callbacks
):
    """Yuklangan PDF qayta yoziladi (object streams): pdf.js uni butun faylni o'qimay ochadi."""
    original = _pdf(4)
    assert b"/ObjStm" not in original
    upload(editor, pdf_deck, django_capture_on_commit_callbacks, pages=4)
    pdf_deck.refresh_from_db()
    data = _stored(pdf_deck)
    assert b"/ObjStm" in data
    assert pdf_deck.pdf_size == len(data)
    assert len(pdfium.PdfDocument(data)) == 4
    # Faqat bitta PDF qoladi — yuklangan asl nusxa o'chirilgan.
    files = covers_storage().listdir(f"presentations/{pdf_deck.pk}")[1]
    assert files == [pdf_deck.pdf_file.name.rsplit("/", 1)[1]]


def test_upload_keeps_original_when_optimize_fails(
    pdf_deck, editor, django_capture_on_commit_callbacks, monkeypatch
):
    monkeypatch.setattr("apps.content.pdfmeta.optimize", lambda handle, dest: False)
    upload(editor, pdf_deck, django_capture_on_commit_callbacks, pages=2)
    pdf_deck.refresh_from_db()
    assert _stored(pdf_deck).startswith(b"%PDF-")
    assert b"/ObjStm" not in _stored(pdf_deck)
    assert pdf_deck.page_count == 2


def test_optimize_command_dry_run_then_apply(pdf_deck, django_capture_on_commit_callbacks):
    from django.core.management import call_command

    key = covers_storage().save(f"presentations/{pdf_deck.pk}/old.pdf", io.BytesIO(_pdf(3)))
    pdf_deck.pdf_file.name, pdf_deck.pdf_size, pdf_deck.page_count = key, 1, 3
    pdf_deck.save()

    out = io.StringIO()
    call_command("optimize_presentation_pdfs", stdout=out)
    pdf_deck.refresh_from_db()
    assert pdf_deck.pdf_file.name == key  # standart — hech narsa o'zgarmaydi
    assert "1 ta optimallashtiriladi" in out.getvalue()

    with django_capture_on_commit_callbacks(execute=True):
        call_command("optimize_presentation_pdfs", "--apply", stdout=io.StringIO())
    pdf_deck.refresh_from_db()
    assert pdf_deck.pdf_file.name != key
    assert b"/ObjStm" in _stored(pdf_deck)
    assert not covers_storage().exists(key)

    out = io.StringIO()
    call_command("optimize_presentation_pdfs", "--apply", stdout=out)
    assert "0 ta optimallashtirildi, 1 ta o'tkazildi" in out.getvalue()
