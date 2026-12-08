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


def test_design_change_replaces_backgrounds(
    subject, design_bytes, converter, django_capture_on_commit_callbacks
):
    editor = client_as("editor")
    with django_capture_on_commit_callbacks(execute=True):
        template_id = upload(editor, design_bytes).data["id"]
    old = PptxTemplate.objects.get(pk=template_id).html_theme["content"]["background"]
    assert covers_storage().exists(old)

    url = f"/api/v1/admin/presentations/templates/{template_id}/"
    with django_capture_on_commit_callbacks(execute=True):
        response = editor.patch(url, {"accent": "112233"}, format="json")
    assert response.status_code == 200, response.data
    theme = PptxTemplate.objects.get(pk=template_id).html_theme
    assert theme["content"]["style"]["accent"] == "112233"
    assert theme["content"]["background"] != old
    assert not covers_storage().exists(old)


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
