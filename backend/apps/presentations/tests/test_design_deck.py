# ruff: noqa: F811 — test_pptx fixture'lari import qilingan
"""Yangi tizim («type bo'yicha chizish», `deck/`): registry, tekshiruv, chizish va API."""

import io

import pytest
from PIL import Image
from pptx import Presentation as PptxFile
from pptx.enum.dml import MSO_FILL
from pptx.util import Emu

from apps.presentations import pptx_services
from apps.presentations.deck.registry import (
    MAX_SLIDES,
    MIN_SLIDES,
    REGISTRY,
    describe,
    limits,
    sample_deck,
)
from apps.presentations.deck.render import ending_slide, render_design
from apps.presentations.deck.stress import extreme_deck
from apps.presentations.deck.validate import validate_design
from apps.presentations.models import DeckPreview, PptxTemplate, RenderStatus
from apps.presentations.pptx_rules import inspect_template
from apps.presentations.pptx_sample import DARK, GEOGRAFIYA, build_design_template, build_template

from .conftest import client_as
from .test_pptx import converter, subject, upload  # noqa: F401 — fixture'lar

PHASE_1 = {
    "title",
    "subtitle_description",
    "definition",
    "cards_4",
    "comparison_2",
    "timeline",
    "quiz",
    "summary",
}


def design_of(data: bytes) -> dict:
    report = inspect_template(data)
    assert report.errors == [] and report.kind == "design", report.errors
    return report.design


@pytest.fixture(scope="module")
def light_template() -> bytes:
    return build_design_template()


@pytest.fixture(scope="module")
def dark_template() -> bytes:
    return build_design_template(DARK)


def _picture(color: str, size=(160, 90)) -> io.BytesIO:
    out = io.BytesIO()
    Image.new("RGB", size, f"#{color}").save(out, "PNG")
    out.seek(0)
    return out


def canva_like() -> bytes:
    """Canva eksporti kabi: maketlar nomsiz, fon (rasm) va bezak slaydlarning o'zida.
    1 — titul, 2 — yarmida katta rasm, 3 — faqat fon (matn uchun eng keng)."""
    prs = PptxFile()  # standart Office mavzusi (Canva eksporti kabi)
    prs.slide_width, prs.slide_height = Emu(12192000), Emu(6858000)
    layouts = list(prs.slide_layouts)
    for number, layout in enumerate(layouts):
        layout._element.cSld.set("name", f"Blank {number}")
    width, height = prs.slide_width, prs.slide_height
    for number in range(3):
        slide = prs.slides.add_slide(layouts[1])
        slide.shapes.add_picture(_picture("7A4E2D"), 0, 0, width, height)
        if number == 1:
            slide.shapes.add_picture(_picture("DDDDDD"), width // 2, 0, width // 2, height)
        box = slide.shapes.add_textbox(Emu(914400), Emu(914400), Emu(4 * 914400), Emu(914400))
        box.text_frame.text = "Matn o'chiriladi"
        dot = slide.shapes.add_shape(9, width // 2, height // 2, Emu(200000), Emu(200000))
        dot.name = "Nuqta"  # o'rtadagi mayda bezak — fonda qolmaydi
    out = io.BytesIO()
    prs.save(out)
    return out.getvalue()


# --- Registry ---


def test_registry_has_phase_1_types_and_valid_samples():
    assert set(REGISTRY) >= PHASE_1
    for name, item in REGISTRY.items():
        assert item.schema.model_validate(item.sample), name
        assert limits(item.schema), name
    slides, errors = validate_design(sample_deck())
    assert errors == {} and MIN_SLIDES <= len(slides) <= MAX_SLIDES


def test_describe_lists_limits():
    data = describe()
    cards = next(item for item in data["types"] if item["type"] == "cards_4")
    paths = {field["path"]: field for field in cards["fields"]}
    assert paths["items"]["kind"] == "list" and paths["items"]["max"] == 4
    assert paths["items.*.title"]["kind"] == "text" and paths["items.*.title"]["max"] == 40
    assert data["first"] == "title" and data["last"] == "summary"


# --- Tekshiruv ---


def test_validate_design_reports_paths_and_deck_rules():
    deck = sample_deck()
    deck["slides"][1] = {"type": "definition", "term": "x" * 61, "text": "Matn", "extra": 1}
    deck["slides"] = [deck["slides"][-1], *deck["slides"][1:3]]
    _slides, errors = validate_design(deck)
    assert errors["slides"] == ["too_few"]
    assert errors["slides.0.type"] == ["first_must_be_title"]
    assert errors["slides.2.type"] == ["last_must_be_summary"]
    assert errors["slides.1.term"] == ["too_long"]
    assert errors["slides.1.extra"] == ["unknown_field"]


def test_validate_design_unknown_type_and_quiz_answer():
    deck = sample_deck()
    deck["slides"][2] = {"type": "nimadir"}
    quiz = next(i for i, s in enumerate(deck["slides"]) if s["type"] == "quiz")
    deck["slides"][quiz] = {**deck["slides"][quiz], "answer": 4}
    _slides, errors = validate_design(deck)
    assert errors["slides.2.type"] == ["unknown_type"]
    assert any(key.startswith(f"slides.{quiz}.answer") for key in errors)


# --- Chizish ---


@pytest.mark.parametrize("tone", ["light", "dark"])
@pytest.mark.parametrize("deck", ["sample", "extreme"])
def test_render_has_no_overflow(light_template, dark_template, tone, deck):
    template = dark_template if tone == "light" else light_template
    design = design_of(template)
    assert design["text_tone"]["content"] == tone
    raw = sample_deck() if deck == "sample" else extreme_deck()
    slides, errors = validate_design(raw)
    assert errors == {}
    result = render_design(template, slides, design, raw["topic"])
    assert result.overflows == []
    prs = PptxFile(io.BytesIO(result.data))
    assert len(prs.slides) == len(slides)


def test_ending_slide_only_for_full_deck(light_template):
    design = design_of(light_template)
    raw = sample_deck()
    slides, _errors = validate_design(raw)
    full = render_design(light_template, slides, design, raw["topic"], ending=True, grade=8)
    prs = PptxFile(io.BytesIO(full.data))
    assert len(prs.slides) == len(slides) + 1
    last = " ".join(
        shape.text_frame.text for shape in prs.slides[-1].shapes if shape.has_text_frame
    )
    expected = ending_slide(8, raw["topic"])
    assert expected["title"] in last and "8-sinf" in last and raw["topic"] in last
    assert expected["description"] in last
    assert full.overflows == []


def test_render_respects_safe_area(light_template):
    design = design_of(light_template)
    design["safe_area"]["content"] = {"left": 30, "top": 20, "right": 10, "bottom": 10}
    design["accent"] = "0E7C66"
    slides, _ = validate_design(sample_deck())
    prs = PptxFile(io.BytesIO(render_design(light_template, slides, design).data))
    width, height = prs.slide_width, prs.slide_height
    for slide in list(prs.slides)[1:]:
        for shape in slide.shapes:
            if shape.is_placeholder:
                continue
            assert shape.left >= width * 0.3 - 2, shape.name
            assert shape.top >= height * 0.2 - 2, shape.name
            assert shape.left + shape.width <= width * 0.9 + 2, shape.name
    fills = {
        str(shape.fill.fore_color.rgb)
        for slide in prs.slides
        for shape in slide.shapes
        if hasattr(shape, "fill") and shape.fill.type == 1
    }
    assert "0E7C66" in fills  # admin tanlagan rang


def test_canva_like_template_uses_slides_as_backgrounds():
    data = canva_like()
    design = design_of(data)
    assert design["mode"] == "slides"
    # 2-slaydning yarmi rasm — oddiy slayd foni sifatida keng 3-slayd taxmin qilinadi
    assert (design["title_slide"], design["content_slide"], design["slide_count"]) == (1, 3, 3)
    # Standart Office mavzusi, shakl ranglari yo'q — rang fon rasmidan (jigarrang)
    red, green, blue = (int(design["accent"][i : i + 2], 16) for i in (0, 2, 4))
    assert red > green > blue
    assert design["text_tone"]["content"] == "light"

    slides, _ = validate_design(sample_deck())
    result = PptxFile(io.BytesIO(render_design(data, slides, design).data))
    assert len(result.slides) == len(slides)  # shablon slaydlari olib tashlangan
    texts = [
        shape.text_frame.text for s in result.slides for shape in s.shapes if shape.has_text_frame
    ]
    assert "Matn o'chiriladi" not in texts
    assert not any(shape.name == "Nuqta" for s in result.slides for shape in s.shapes)


def test_template_without_content_layout_or_slides_is_rejected():
    prs = PptxFile(io.BytesIO(build_design_template()))
    for layout in prs.slide_layouts:
        layout._element.cSld.set("name", "boshqa")
    out = io.BytesIO()
    prs.save(out)
    assert inspect_template(out.getvalue()).errors == ["layout_missing:content"]


# --- API ---


def test_upload_design_template_and_update_settings(subject, light_template):
    editor = client_as("editor")
    response = upload(editor, light_template)
    assert response.status_code == 201, response.data
    assert response.data["kind"] == "design"
    assert response.data["design"]["mode"] == "layouts"
    url = f"/api/v1/admin/presentations/templates/{response.data['id']}/"

    body = {
        "safe_area": {
            "title": {"left": 10, "top": 10, "right": 10, "bottom": 47},
            "content": {"left": 10, "top": 15, "right": 13, "bottom": 12},
        },
        "text_tone": {"title": "light", "content": "light"},
    }
    updated = editor.patch(url, body, format="json")
    assert updated.status_code == 200, updated.data
    assert updated.data["design"]["safe_area"]["content"]["right"] == 13
    assert updated.data["design"]["text_tone"]["content"] == "light"

    accent = editor.patch(url, {"accent": "#a0522d"}, format="json")
    assert accent.data["design"]["accent"] == "A0522D"
    guessed = editor.patch(url, {"accent": None}, format="json")
    assert guessed.status_code == 200 and len(guessed.data["design"]["accent"]) == 6
    assert editor.patch(url, {"accent": "qizil"}, format="json").status_code == 400

    too_small = {**body, "safe_area": {**body["safe_area"], "title": {
        "left": 45, "top": 0, "right": 45, "bottom": 0}}}  # fmt: skip
    bad = editor.patch(url, too_small, format="json")
    assert bad.status_code == 400 and bad.data["details"]["design"] == ["safe_area_too_small"]
    assert client_as("student").patch(url, body, format="json").status_code == 403


def _runs(prs) -> list:
    return [
        run
        for slide in prs.slides
        for shape in slide.shapes
        if shape.has_text_frame
        for paragraph in shape.text_frame.paragraphs
        for run in paragraph.runs
    ]


def test_fonts_colors_and_border_from_settings(subject, light_template):
    editor = client_as("editor")
    created = upload(editor, light_template).data
    assert "Montserrat" in created["font_choices"]
    url = f"/api/v1/admin/presentations/templates/{created['id']}/"
    body = {
        "heading_font": "Montserrat",
        "body_font": "Lato",
        "colors": {"content": {"heading": "#aa0000", "text": "112233", "card": "FFF8E1",
                               "card_text": None, "border": "#00aa00"}},
        "border_width": 2,
    }  # fmt: skip
    updated = editor.patch(url, body, format="json")
    assert updated.status_code == 200, updated.data
    design = updated.data["design"]
    assert design["heading_font"] == "Montserrat" and design["border_width"] == 2
    assert design["colors"]["content"]["heading"] == "AA0000"
    assert design["colors"]["title"]["heading"] is None  # berilmagan tur — avtomatik

    # Faqat titul ranglari o'zgarsa, oddiy slayd ranglari saqlanadi.
    title_only = {"colors": {"title": {"heading": "FFFFFF"}}}
    kept = editor.patch(url, title_only, format="json").data["design"]["colors"]
    assert kept["title"]["heading"] == "FFFFFF" and kept["content"]["border"] == "00AA00"

    assert editor.patch(url, {"heading_font": "Comic Sans"}, format="json").status_code == 400
    assert (
        editor.patch(url, {"colors": {"content": {"text": "red"}}}, format="json").status_code
        == 400
    )
    assert editor.patch(url, {"border_width": 9}, format="json").status_code == 400

    template = PptxTemplate.objects.get(pk=created["id"])
    slides = [REGISTRY["title"].sample, REGISTRY["cards_4"].sample]
    prs = PptxFile(io.BytesIO(render_design(light_template, slides, template.design).data))
    content = _runs(
        PptxFile(io.BytesIO(render_design(light_template, slides[1:], template.design).data))
    )
    heading = next(run for run in content if run.text == slides[1]["title"])
    assert heading.font.name == "Montserrat" and str(heading.font.color.rgb) == "AA0000"
    card_text = next(run for run in content if run.text == slides[1]["items"][0]["text"])
    assert card_text.font.name == "Lato"
    assert str(card_text.font.color.rgb) not in ("112233", "AA0000")  # karta matni — kartaga mos
    cards = [shape for shape in prs.slides[1].shapes if shape.name == "card"]
    assert cards and all(str(shape.fill.fore_color.rgb) == "FFF8E1" for shape in cards)
    assert all(str(shape.line.color.rgb) == "00AA00" for shape in cards)
    title = next(run for run in _runs(prs) if run.text == slides[0]["title"])
    assert str(title.font.color.rgb) == "FFFFFF"

    no_border = editor.patch(url, {"border_width": 0}, format="json").data["design"]
    plain = PptxFile(io.BytesIO(render_design(light_template, slides[1:], no_border).data))
    cards = [shape for shape in plain.slides[0].shapes if shape.name == "card"]
    assert cards and all(shape.line.fill.type == MSO_FILL.BACKGROUND for shape in cards)


def test_patch_legacy_template_is_rejected(subject):
    editor = client_as("editor")
    template = upload(editor, build_template(GEOGRAFIYA)).data
    response = editor.patch(
        f"/api/v1/admin/presentations/templates/{template['id']}/",
        {"text_tone": {"title": "dark", "content": "dark"}},
        format="json",
    )
    assert response.status_code == 400
    assert response.data["details"]["design"] == ["not_design_template"]


def test_slide_types_endpoint(db):
    response = client_as("editor").get("/api/v1/admin/presentations/slide-types/")
    assert response.status_code == 200
    assert {item["type"] for item in response.data["types"]} >= PHASE_1
    assert response.data["sample_deck"]["slides"][0]["type"] == "title"
    assert client_as("student").get("/api/v1/admin/presentations/slide-types/").status_code == 403


def test_validate_endpoint_uses_template_kind(subject, light_template):
    editor = client_as("editor")
    design = upload(editor, light_template).data["id"]
    legacy = upload(editor, build_template(GEOGRAFIYA), name="Eski").data["id"]
    url = "/api/v1/admin/presentations/validate/"

    ok = editor.post(url, {"deck": sample_deck(), "pptx_template": design}, format="json")
    assert ok.status_code == 200 and ok.data["valid"], ok.data

    old = editor.post(url, {"deck": sample_deck(), "pptx_template": legacy}, format="json")
    assert not old.data["valid"]
    assert old.data["errors"]["slides.1.type"] == ["layout_missing:content"]

    # Shablonsiz: yangi type bor — yangi qoidalar
    assert editor.post(url, {"deck": sample_deck()}, format="json").data["valid"]


def test_design_deck_is_rendered(
    subject,
    light_template,
    converter,
    django_capture_on_commit_callbacks,
):
    editor = client_as("editor")
    template = upload(editor, light_template).data["id"]
    body = {
        "subject": "geografiya",
        "grade": 9,
        "topic": "Kashfiyotlar",
        "source": "json",
        "pptx_template": template,
        "deck": sample_deck(),
    }
    with django_capture_on_commit_callbacks(execute=True):
        response = editor.post("/api/v1/admin/presentations/", body, format="json")
    assert response.status_code == 201, response.data
    # JSON slaydlari + oxirida yakuniy slayd («E'tiboringiz uchun rahmat!»).
    assert converter == [len(sample_deck()["slides"]) + 1]
    detail = editor.get(f"/api/v1/admin/presentations/{response.data['id']}/").data
    assert detail["render_status"] == RenderStatus.READY


def test_preview_flow(subject, light_template, converter, django_capture_on_commit_callbacks):
    editor = client_as("editor")
    template = upload(editor, light_template).data["id"]
    url = "/api/v1/admin/presentations/preview/"

    bad = editor.post(url, {"deck": {"slides": []}, "pptx_template": template}, format="json")
    assert bad.status_code == 400 and "slides" in bad.data["details"]

    with django_capture_on_commit_callbacks(execute=True):
        response = editor.post(
            url, {"deck": sample_deck(), "pptx_template": template}, format="json"
        )
    assert response.status_code == 201, response.data
    detail = editor.get(f"{url}{response.data['id']}/").data
    assert detail["render_status"] == RenderStatus.READY
    assert detail["page_count"] == len(sample_deck()["slides"]) + 1  # + yakuniy slayd
    assert detail["pdf_url"] and detail["pptx_url"] and detail["warnings"] == []
    assert DeckPreview.objects.count() == 1
    assert PptxTemplate.objects.filter(pk=template).exists()


def test_preview_purges_old(subject, light_template, monkeypatch):
    from datetime import timedelta

    from django.utils import timezone

    monkeypatch.setattr(pptx_services, "render_preview", lambda _pk: None)
    old = DeckPreview.objects.create(slides=[], topic="eski")
    DeckPreview.objects.filter(pk=old.pk).update(created_at=timezone.now() - timedelta(days=2))
    editor = client_as("editor")
    template = upload(editor, light_template).data["id"]
    editor.post(
        "/api/v1/admin/presentations/preview/",
        {"deck": sample_deck(), "pptx_template": template},
        format="json",
    )
    assert not DeckPreview.objects.filter(pk=old.pk).exists()


def test_upload_autofills_layout_from_base(
    subject, light_template, converter, django_capture_on_commit_callbacks
):
    from apps.presentations.deck import layouts as deck_layouts
    from apps.presentations.models import LayoutFill

    element = {"x": 10, "y": 5, "w": 80, "h": 20, "visible": True, "style": {"color": "#FFFFFF"}}
    base = PptxTemplate.objects.create(
        name="Base", subject_slug="geografiya", kind="design", is_base_layout=True,
        slide_layouts={"plan": {"title": element}},
    )  # fmt: skip
    editor = client_as("editor")
    with django_capture_on_commit_callbacks(execute=True):
        created = upload(editor, light_template)
    assert created.status_code == 201, created.data
    template = PptxTemplate.objects.get(pk=created.data["id"])
    assert template.layout_source_id == base.pk
    if template.layout_fill == LayoutFill.PENDING:  # fon tayyorlanmagan bo'lsa ham to'ladi
        pytest.fail("maket to'ldirilmadi")
    assert template.layout_fill == LayoutFill.AUTO
    colored = template.slide_layouts["plan"]["title"]["style"]["color"]
    surface = deck_layouts.surfaces(template.html_theme, template.design)["content"]
    from apps.presentations.deck.style import contrast

    assert contrast(colored.lstrip("#"), surface) >= deck_layouts.MIN_CONTRAST
    assert template.design["text_tone"]["content"] == deck_layouts.tone_of(surface)

    # `none` — standart maket
    with django_capture_on_commit_callbacks(execute=True):
        plain = upload(editor, light_template, layout_from="none")
    assert PptxTemplate.objects.get(pk=plain.data["id"]).layout_fill == ""
