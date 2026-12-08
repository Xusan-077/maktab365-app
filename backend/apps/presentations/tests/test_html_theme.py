# ruff: noqa: F811 — test_pptx fixture'lari import qilingan
"""HTML renderer temasi: yuklashda fon rasmlari va uslub chiqariladi, API'da beriladi."""

import io

import pytest
from django.core.management import call_command
from PIL import Image

from apps.content.storage import covers_storage
from apps.presentations import pptx_services
from apps.presentations.deck import html_theme
from apps.presentations.models import PptxTemplate
from apps.presentations.pptx_sample import GEOGRAFIYA, build_design_template, build_template

from .conftest import client_as
from .test_pptx import converter, fake_pdf, subject, upload  # noqa: F401 — fixture'lar

STYLE_KEYS = {
    "heading_font", "body_font", "text", "muted", "accent", "accent2", "on_accent", "card",
    "card_alpha", "card_text", "card_muted", "tone", "heading", "border", "border_pt",
}  # fmt: skip


@pytest.fixture(scope="module")
def design_bytes() -> bytes:
    return build_design_template()


def test_build_gives_backgrounds_and_styles(design_bytes):
    from apps.presentations.pptx_rules import inspect_template

    design = inspect_template(design_bytes).design
    pages = []

    def to_pdf(pptx: bytes) -> bytes:
        from pptx import Presentation as PptxFile

        pages.append(len(PptxFile(io.BytesIO(pptx)).slides))
        return fake_pdf(pages[-1])

    result = html_theme.build(design_bytes, design, to_pdf)
    assert pages == [2]  # faqat titul va oddiy slayd foni, shablon slaydlari tashlanadi
    assert set(result.images) == {"title", "content"}
    for kind in ("title", "content"):
        image = Image.open(io.BytesIO(result.images[kind]))
        assert image.size == (1920, 1080) and image.format == "WEBP"
        part = result.theme[kind]
        assert set(part["style"]) == STYLE_KEYS
        assert part["safe_area"] == design["safe_area"][kind]
        assert part["surface"] == "FFFFFF"  # soxta PDF oq
    assert result.theme["version"] == html_theme.VERSION
    assert result.theme["source"] == html_theme.background_source(design)


def test_upload_exposes_theme(subject, design_bytes, converter, django_capture_on_commit_callbacks):
    editor = client_as("editor")
    with django_capture_on_commit_callbacks(execute=True):
        response = upload(editor, design_bytes)
    assert response.status_code == 201, response.data
    theme = editor.get("/api/v1/admin/presentations/templates/").data[0]["html_theme"]
    assert theme["version"] == html_theme.VERSION
    for kind in ("title", "content"):
        assert theme[kind]["background_url"].endswith(".webp")
        assert set(theme[kind]["style"]) == STYLE_KEYS
        assert set(theme[kind]["safe_area"]) == {"left", "top", "right", "bottom"}


def _themed(editor, design_bytes, capture) -> str:
    with capture(execute=True):
        return upload(editor, design_bytes).data["id"]


def test_style_change_restyles_without_libreoffice(
    subject, design_bytes, converter, django_capture_on_commit_callbacks
):
    editor = client_as("editor")
    template_id = _themed(editor, design_bytes, django_capture_on_commit_callbacks)
    old = PptxTemplate.objects.get(pk=template_id).html_theme
    converter.clear()

    url = f"/api/v1/admin/presentations/templates/{template_id}/"
    with django_capture_on_commit_callbacks(execute=True):
        response = editor.patch(url, {"accent": "112233"}, format="json")
    assert response.status_code == 200, response.data
    assert response.data["html_theme"]["content"]["style"]["accent"] == "112233"  # darhol
    theme = PptxTemplate.objects.get(pk=template_id).html_theme
    assert theme["content"]["background"] == old["content"]["background"]
    assert covers_storage().exists(old["content"]["background"])
    assert converter == [1]  # faqat kartadagi rasm; fonlar qayta chizilmadi


def test_background_change_rebuilds(
    subject, design_bytes, converter, django_capture_on_commit_callbacks
):
    editor = client_as("editor")
    template_id = _themed(editor, design_bytes, django_capture_on_commit_callbacks)
    old = PptxTemplate.objects.get(pk=template_id).html_theme["content"]["background"]

    url = f"/api/v1/admin/presentations/templates/{template_id}/"
    with django_capture_on_commit_callbacks(execute=True):
        response = editor.patch(url, {"content_slide": 1}, format="json")
    assert response.status_code == 200, response.data
    theme = PptxTemplate.objects.get(pk=template_id).html_theme
    assert theme["content"]["background"] != old
    assert theme["source"]["content_slide"] == 1
    assert not covers_storage().exists(old)


def _preview(editor, template_id, body):
    url = f"/api/v1/admin/presentations/templates/{template_id}/theme-preview/"
    return editor.post(url, body, format="json")


def test_theme_preview_is_not_saved(
    subject, design_bytes, converter, django_capture_on_commit_callbacks
):
    editor = client_as("editor")
    template_id = _themed(editor, design_bytes, django_capture_on_commit_callbacks)
    before = PptxTemplate.objects.get(pk=template_id)
    converter.clear()
    area = {"left": 12, "top": 20, "right": 12, "bottom": 10}
    body = {
        "safe_area": {"title": area, "content": area},
        "colors": {"content": {"heading": "AA0000"}},
        "heading_font": "Montserrat",
    }
    response = _preview(editor, template_id, body)
    assert response.status_code == 200, response.data
    content = response.data["content"]
    assert content["safe_area"] == area
    assert content["style"]["heading"] == "AA0000"
    assert content["style"]["heading_font"] == "Montserrat"
    assert content["background_url"].endswith(".webp")
    assert converter == []  # LibreOffice'siz
    after = PptxTemplate.objects.get(pk=template_id)
    assert (after.design, after.html_theme) == (before.design, before.html_theme)


def test_theme_preview_errors(subject, design_bytes, converter):
    editor = client_as("editor")
    template_id = upload(editor, design_bytes).data["id"]  # tema hali yo'q
    response = _preview(editor, template_id, {"accent": "112233"})
    assert response.status_code == 409
    assert response.data["code"] == "theme_pending"

    narrow = {"left": 45, "top": 10, "right": 45, "bottom": 10}
    response = _preview(editor, template_id, {"safe_area": {"title": narrow, "content": narrow}})
    assert response.status_code == 400
    assert (
        client_as("student")
        .post(
            f"/api/v1/admin/presentations/templates/{template_id}/theme-preview/", {}, format="json"
        )
        .status_code
        == 403
    )


def test_legacy_template_has_no_theme(subject, converter, django_capture_on_commit_callbacks):
    editor = client_as("editor")
    with django_capture_on_commit_callbacks(execute=True):
        response = upload(editor, build_template(GEOGRAFIYA))
    assert response.status_code == 201
    assert response.data["html_theme"] is None
    assert PptxTemplate.objects.get(pk=response.data["id"]).html_theme == {}


def test_failed_build_keeps_template(subject, design_bytes, monkeypatch):
    editor = client_as("editor")
    template_id = upload(editor, design_bytes).data["id"]

    def broken(_pptx: bytes) -> bytes:
        raise RuntimeError("soffice yo'q")

    monkeypatch.setattr(pptx_services.pptx_convert, "to_pdf", broken)
    assert pptx_services.build_template_theme(template_id) is False
    assert PptxTemplate.objects.get(pk=template_id).html_theme == {}


def test_command_fills_missing(subject, design_bytes, converter):
    editor = client_as("editor")
    template_id = upload(editor, design_bytes).data["id"]  # on_commit ishlamadi — tema yo'q
    assert PptxTemplate.objects.get(pk=template_id).html_theme == {}
    call_command("template_themes", "--missing-only")
    assert PptxTemplate.objects.get(pk=template_id).html_theme["title"]["background"]
