"""PPTX shablonlar: tekshiruv qoidalari, JSON'ni joylash, fonda tayyorlash va API."""

import io
import json
import zipfile
from pathlib import Path

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from PIL import Image
from pptx import Presentation as PptxFile

from apps.content.models import Subject
from apps.presentations import pptx_convert, pptx_services
from apps.presentations.deck_rules import validate_deck
from apps.presentations.deck_split import deck_pages
from apps.presentations.models import PptxTemplate, Presentation, RenderStatus
from apps.presentations.pptx_render import fit_scale, render_deck
from apps.presentations.pptx_rules import LAYOUT_RULES, inspect_template
from apps.presentations.pptx_sample import GEOGRAFIYA, build_template

from .conftest import client_as, contract

SAMPLE = Path(__file__).resolve().parents[4] / "frontend/src/lib/template-decks/sample.json"


def sample() -> dict:
    return json.loads(SAMPLE.read_text(encoding="utf-8"))


def sample_slides() -> list[dict]:
    slides, errors = validate_deck(sample())
    assert errors == {}
    return slides


@pytest.fixture(scope="module")
def template_bytes() -> bytes:
    return build_template(GEOGRAFIYA)


def _edit(data: bytes, change) -> bytes:
    prs = PptxFile(io.BytesIO(data))
    change(prs)
    out = io.BytesIO()
    prs.save(out)
    return out.getvalue()


def _layout(prs, name):
    return next(layout for layout in prs.slide_layouts if layout.name == name)


def fake_pdf(pages: int) -> bytes:
    images = [Image.new("RGB", (320, 180), "white") for _ in range(pages)]
    out = io.BytesIO()
    images[0].save(out, "PDF", save_all=True, append_images=images[1:])
    return out.getvalue()


# --- Qoidalar ---


def test_sample_template_passes_and_lists_layouts(template_bytes):
    report = inspect_template(template_bytes)
    assert report.errors == []
    assert set(report.layouts) == set(LAYOUT_RULES)
    assert report.layouts["points"] == ["title", "item_1", "item_2", "item_3", "item_4"]
    assert report.fonts == ["Calibri"] and report.missing_fonts == []


def test_missing_layout_and_placeholder_are_reported(template_bytes):
    def change(prs):
        _layout(prs, "quiz")._element.cSld.set("name", "savol")
        item = next(p for p in _layout(prs, "points").placeholders if p.name == "item_3")
        item.name = "band 3"

    report = inspect_template(_edit(template_bytes, change))
    assert "layout_missing:quiz" in report.errors
    assert "placeholder_missing:points:item_3" in report.errors
    assert len(report.errors) == 2 and report.kind == "legacy"


def test_names_ignore_case_and_spaces(template_bytes):
    def change(prs):
        _layout(prs, "plan")._element.cSld.set("name", " Plan ")
        next(p for p in _layout(prs, " Plan ").placeholders if p.name == "item_1").name = "Item_1 "

    assert inspect_template(_edit(template_bytes, change)).errors == []


def test_rejects_non_pptx_and_zip_bomb(settings):
    assert inspect_template(b"%PDF-1.7").errors == ["invalid_file"]
    out = io.BytesIO()
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as archive:
        archive.writestr("big.xml", b"0" * (80 * 1024 * 1024))
    assert inspect_template(out.getvalue()).errors == ["unsafe_archive"]
    settings.PPTX_TEMPLATE_MAX_BYTES = 10
    assert inspect_template(b"PK" + b"0" * 20).errors == ["file_too_large"]


def test_unknown_fonts_are_warned(template_bytes):
    a = "{http://schemas.openxmlformats.org/drawingml/2006/main}"

    def change(prs):
        rpr = next(_layout(prs, "title").placeholders[0]._element.iter(f"{a}defRPr"))
        rpr.append(rpr.makeelement(f"{a}latin", {"typeface": "Papyrus"}))

    report = inspect_template(_edit(template_bytes, change))
    assert report.errors == [] and report.missing_fonts == ["Papyrus"]


# --- Joylash ---


def _texts(slide) -> list[str]:
    return [shape.text_frame.text for shape in slide.shapes if shape.has_text_frame]


def test_render_fills_every_page(template_bytes):
    slides = sample_slides()
    prs = PptxFile(io.BytesIO(render_deck(template_bytes, slides, "Okeanlar")))
    pages = deck_pages(slides)
    assert len(prs.slides) == len(pages) == 13
    assert [slide.slide_layout.name for slide in prs.slides] == [
        page.slide["type"] for page in pages
    ]
    assert _texts(prs.slides[0])[:1] == [slides[0]["title"]]
    # 7 band → 4 + 3: sarlavhada (1/2), ikkinchi bo'lakda ishlatilmagan joy yo'q.
    split = [i for i, page in enumerate(pages) if page.part]
    first, second = prs.slides[split[0]], prs.slides[split[1]]
    assert _texts(first)[0].endswith("(1/2)") and _texts(second)[0].endswith("(2/2)")
    assert len(second.placeholders) == 1 + len(pages[split[1]].slide["items"])
    assert all(text.strip() for text in _texts(second))
    assert prs.core_properties.title == "Okeanlar"


def test_render_quiz_notes_and_table(template_bytes):
    slides = sample_slides()
    prs = PptxFile(io.BytesIO(render_deck(template_bytes, slides)))
    pages = deck_pages(slides)
    quiz_at = next(i for i, page in enumerate(pages) if page.slide["type"] == "quiz")
    quiz = pages[quiz_at].slide
    notes = prs.slides[quiz_at].notes_slide.notes_text_frame.text
    assert notes.startswith("To‘g‘ri javob: ") and quiz["options"][quiz["answer"]] in notes
    assert any(text.startswith("A) ") for text in _texts(prs.slides[quiz_at]))
    table_at = next(i for i, page in enumerate(pages) if page.slide["type"] == "table")
    tables = [shape for shape in prs.slides[table_at].shapes if shape.has_table]
    source = pages[table_at].slide
    assert len(tables) == 1
    assert len(tables[0].table.rows) == len(source["rows"]) + 1
    assert tables[0].table.cell(0, 0).text == source["columns"][0]


def test_layout_prompt_text_is_not_left_on_layouts(template_bytes):
    """LibreOffice maket joyini namuna matni bilan chizmasin (ishlatilmagan `item_4`)."""
    prs = PptxFile(io.BytesIO(render_deck(template_bytes, sample_slides())))
    for layout in prs.slide_layouts:
        for placeholder in layout.placeholders:
            assert placeholder.text_frame.text == ""


def test_fit_scale_shrinks_only_overflowing_text():
    box_w, box_h = int(5 * 914400), int(1 * 914400)
    assert fit_scale(box_w, box_h, ["Qisqa band"], 22) == 1.0
    scale = fit_scale(box_w, box_h, ["Juda uzun matn " * 12], 22)
    assert 0.4 <= scale < 1


# --- API va fonda tayyorlash ---


@pytest.fixture
def subject(db):
    return Subject.objects.create(slug="geografiya", title={"uz": "Geografiya"}, order=1)


def upload(client, data: bytes, **over):
    body = {
        "name": "Geografiya",
        "subject": "geografiya",
        "file": SimpleUploadedFile("shablon.pptx", data, content_type="application/octet-stream"),
        **over,
    }
    return client.post("/api/v1/admin/presentations/templates/", body, format="multipart")


@pytest.fixture
def converter(monkeypatch):
    calls = []

    def to_pdf(pptx: bytes) -> bytes:
        calls.append(len(PptxFile(io.BytesIO(pptx)).slides))
        return fake_pdf(calls[-1])

    monkeypatch.setattr(pptx_convert, "to_pdf", to_pdf)
    return calls


def create_deck(client, template, **over):
    body = {
        "subject": "geografiya",
        "grade": 9,
        "topic": "Okeanlar",
        "source": "json",
        "pptx_template": template,
        "deck": sample(),
        **over,
    }
    return client.post("/api/v1/admin/presentations/", body, format="json")


def test_upload_template_and_errors(subject, template_bytes):
    editor = client_as("editor")
    response = upload(editor, template_bytes)
    assert response.status_code == 201, response.data
    assert response.data["subject"] == "geografiya" and response.data["deck_count"] == 0
    assert response.data["file_url"]
    assert editor.get("/api/v1/admin/presentations/templates/").data[0]["name"] == "Geografiya"

    broken = _edit(template_bytes, lambda prs: _layout(prs, "facts")._element.cSld.set("name", "x"))
    bad = upload(editor, broken)
    assert bad.status_code == 400
    assert bad.data["details"]["file"] == ["layout_missing:facts"]
    assert response.data["kind"] == "legacy" and response.data["design"] is None
    assert upload(editor, template_bytes, subject="yoq").data["details"]["subject"] == ["not_found"]
    assert PptxTemplate.objects.count() == 1
    assert upload(client_as("student"), template_bytes).status_code == 403


def test_sample_download(subject):
    response = client_as("editor").get("/api/v1/admin/presentations/templates/sample/")
    assert response.status_code == 200
    assert "attachment" in response["Content-Disposition"]
    report = inspect_template(response.content)
    assert report.errors == [] and report.kind == "design"
    assert report.design["mode"] == "layouts"


def test_pptx_deck_is_rendered_and_public(
    subject, template_bytes, converter, django_capture_on_commit_callbacks
):
    editor = client_as("editor")
    template_id = upload(editor, template_bytes).data["id"]
    with django_capture_on_commit_callbacks(execute=True):
        response = create_deck(editor, template_id)
    assert response.status_code == 201, response.data
    deck = Presentation.objects.get(pk=response.data["id"])
    assert deck.render_status == RenderStatus.READY and deck.render_error == ""
    assert deck.page_count == 13 and converter == [13]
    assert deck.pptx_file and deck.pdf_file and deck.page_cover

    guest = client_as()
    public = guest.get(f"/api/v1/presentations/{deck.pk}/")
    assert public.status_code == 200
    assert public.data["pptx_template"] == template_id and "template_id" not in public.data
    assert public.data["pdf_url"] and public.data["pptx_url"] and public.data["cover_url"]
    assert public.data["slide_count"] == 13
    assert guest.get("/api/v1/presentations/").data["count"] == 1
    # Shablon ishlatilmoqda: o'chirib bo'lmaydi.
    gone = client_as("admin").delete(f"/api/v1/admin/presentations/templates/{template_id}/")
    assert gone.status_code == 409 and gone.data["code"] == "template_in_use"


def test_conversion_failure_keeps_pptx_and_hides_deck(
    subject, template_bytes, monkeypatch, django_capture_on_commit_callbacks
):
    def broken(_pptx):
        raise pptx_convert.ConvertError("converter_unavailable")

    monkeypatch.setattr(pptx_convert, "to_pdf", broken)
    editor = client_as("editor")
    template_id = upload(editor, template_bytes).data["id"]
    with django_capture_on_commit_callbacks(execute=True):
        deck_id = create_deck(editor, template_id).data["id"]
    admin_view = editor.get(f"/api/v1/admin/presentations/{deck_id}/").data
    assert admin_view["render_status"] == "failed"
    assert admin_view["render_error"] == "converter_unavailable"
    assert admin_view["pptx_url"] and admin_view["pdf_url"] is None
    assert client_as().get(f"/api/v1/presentations/{deck_id}/").status_code == 404

    monkeypatch.setattr(pptx_convert, "to_pdf", lambda pptx: fake_pdf(2))
    with django_capture_on_commit_callbacks(execute=True):
        retry = editor.post(f"/api/v1/admin/presentations/{deck_id}/render/")
    assert retry.status_code == 200
    assert Presentation.objects.get(pk=deck_id).render_status == RenderStatus.READY


def test_stale_render_result_is_dropped(subject, template_bytes, converter, db):
    template = pptx_services.create_template(
        None,
        name="G",
        subject="geografiya",
        upload=SimpleUploadedFile("t.pptx", template_bytes),
    )
    deck = Presentation.objects.create(
        title="T", slug="t-1", topic="T", subject_slug="geografiya", grade=9, source="json",
        slides=sample_slides(), pptx_template=template, render_token="new",
    )  # fmt: skip
    pptx_services.render(deck.pk, "old")
    deck.refresh_from_db()
    assert deck.render_status == RenderStatus.NONE and not deck.pptx_file and converter == []


def test_switch_pptx_template_rerenders(
    subject, template_bytes, converter, django_capture_on_commit_callbacks
):
    editor = client_as("editor")
    first = upload(editor, template_bytes).data["id"]
    second = upload(editor, template_bytes, name="Ikkinchi").data["id"]
    with django_capture_on_commit_callbacks(execute=True):
        deck_id = create_deck(editor, first).data["id"]
    url = f"/api/v1/admin/presentations/{deck_id}/"
    # O'sha shablon va o'zgarmagan kontent — qayta tayyorlanmaydi.
    with django_capture_on_commit_callbacks(execute=True):
        editor.patch(url, {"pptx_template": first}, format="json")
    assert converter == [13]
    with django_capture_on_commit_callbacks(execute=True):
        response = editor.patch(url, {"pptx_template": second}, format="json")
    assert response.status_code == 200 and response.data["pptx_template"] == second
    assert converter == [13, 13]


def test_create_requires_pptx_template(subject, template_bytes):
    editor = client_as("editor")
    unknown = create_deck(editor, "00000000-0000-4000-8000-000000000000")
    assert unknown.data["details"]["pptx_template"] == ["unknown_template"]
    none = create_deck(editor, None)
    assert none.status_code == 400


@pytest.mark.parametrize("case", contract("template-deck-split.json")["cases"])
def test_split_contract(case):
    if case["type"] == "table":
        slide = {"type": "table", "title": "T", "columns": ["a", "b"]}
        slide["rows"] = [["x", "y"]] * case["count"]
        key = "rows"
    else:
        slide = {"type": case["type"], "title": "T", "items": ["x"] * case["count"]}
        key = "items"
    assert [len(page.slide[key]) for page in deck_pages([slide])] == case["parts"]


def test_layout_rules_match_contract():
    rules = contract("pptx-template-rules.json")["layouts"]
    assert {kind: (tuple(r["required"]), tuple(r["optional"])) for kind, r in rules.items()} == (
        LAYOUT_RULES
    )


def test_make_pptx_template_command(tmp_path):
    from django.core.management import call_command

    target = tmp_path / "geo.pptx"
    call_command("make_pptx_template", "--palette", "geografiya", "-o", str(target))
    assert inspect_template(target.read_bytes()).errors == []


def test_theme_with_entities_is_rejected(template_bytes):
    """Tema XML'idagi DTD/entity (XXE, «billion laughs») ochilmaydi — fayl rad etiladi."""
    bomb = (
        b'<?xml version="1.0"?><!DOCTYPE t [<!ENTITY a "aaaaaaaaaa">'
        b'<!ENTITY b "&a;&a;&a;&a;&a;&a;&a;&a;&a;&a;">]><t>&b;</t>'
    )

    def change(prs):
        master = prs.slide_masters[0]
        theme = next(
            r.target_part for r in master.part.rels.values() if r.reltype.endswith("/theme")
        )
        theme._blob = bomb

    report = inspect_template(_edit(template_bytes, change))
    assert report.errors == ["invalid_file"]


def test_table_font_is_readable():
    from pptx.util import Inches

    from apps.presentations.pptx_render import table_font_size

    columns = ["Okean", "Maydoni (mln km²)", "O'rtacha chuqurlik (m)"]
    rows = [["Tinch", "178,7", "4028"]] * 6
    # Namuna shablondagi jadval joyi 12.1 × 5.0 dyuym, 7 qator.
    assert table_font_size(Inches(12.1), Inches(5.0), columns, rows) >= 20
    assert table_font_size(Inches(12.1), Inches(5.0), columns, rows[:3]) == 24
    long = [["juda uzun matn " * 6] * 3] * 6
    assert table_font_size(Inches(6), Inches(3), columns, long) == 12


# --- Worker'siz: so'rov ichida aylantirish ---


@pytest.mark.django_db(transaction=True)
def test_inline_render_is_ready_in_response(template_bytes, converter, settings):
    """Standart (`PPTX_RENDER_ASYNC=False`): javobda natija tayyor, qayta tayyorlashda ham."""
    settings.PPTX_RENDER_ASYNC = False
    Subject.objects.create(slug="geografiya", title={"uz": "Geografiya"}, order=1)
    editor = client_as("editor")
    template_id = upload(editor, template_bytes).data["id"]
    response = create_deck(editor, template_id)
    assert response.status_code == 201, response.data
    assert response.data["render_status"] == "ready" and response.data["slide_count"] == 13
    assert response.data["pdf_url"] and response.data["pptx_url"]

    retry = editor.post(f"/api/v1/admin/presentations/{response.data['id']}/render/")
    # 0, 1 — kartadagi rasm (slayd yo'q — namuna titul), so'ng taqdimot ikki marta.
    assert retry.data["render_status"] == "ready" and converter == [0, 1, 13, 13]


@pytest.mark.django_db(transaction=True)
def test_inline_render_failure_and_retry(template_bytes, monkeypatch, settings):
    settings.PPTX_RENDER_ASYNC = False
    Subject.objects.create(slug="geografiya", title={"uz": "Geografiya"}, order=1)

    def broken(_pptx):
        raise pptx_convert.ConvertError("convert_timeout")

    monkeypatch.setattr(pptx_convert, "to_pdf", broken)
    editor = client_as("editor")
    template_id = upload(editor, template_bytes).data["id"]
    created = create_deck(editor, template_id)
    assert created.data["render_status"] == "failed"
    assert created.data["render_error"] == "convert_timeout"

    monkeypatch.setattr(pptx_convert, "to_pdf", lambda pptx: fake_pdf(3))
    retry = editor.post(f"/api/v1/admin/presentations/{created.data['id']}/render/")
    assert retry.data["render_status"] == "ready" and retry.data["render_error"] == ""


def test_async_mode_queues_celery_task(
    subject, template_bytes, monkeypatch, settings, django_capture_on_commit_callbacks
):
    """Worker qaytarilsa: `PPTX_RENDER_ASYNC=True` — javobda «queued», natija task'da."""
    from apps.presentations import tasks

    settings.PPTX_RENDER_ASYNC = True
    queued = []
    monkeypatch.setattr(tasks.render_pptx_deck, "delay", lambda *args: queued.append(args))
    editor = client_as("editor")
    template_id = upload(editor, template_bytes).data["id"]
    with django_capture_on_commit_callbacks(execute=True):
        response = create_deck(editor, template_id)
    assert response.data["render_status"] == "queued"
    assert queued == [(response.data["id"], Presentation.objects.get().render_token)]


@pytest.mark.django_db(transaction=True)
def test_only_one_conversion_at_a_time():
    """Navbat: boshqa jarayon aylantirayotgan bo'lsa kutadi, `wait` tugasa `converter_busy`."""
    from django.db import connections

    other = connections.create_connection("default")
    try:
        with other.cursor() as cursor:
            cursor.execute("SELECT pg_advisory_lock(%s)", [pptx_convert.LOCK_KEY])
        with (
            pytest.raises(pptx_convert.ConvertError) as busy,
            pptx_convert.conversion_slot(wait=0.6),
        ):
            pass
        assert busy.value.code == "converter_busy"
        with other.cursor() as cursor:
            cursor.execute("SELECT pg_advisory_unlock(%s)", [pptx_convert.LOCK_KEY])
        with pptx_convert.conversion_slot(wait=0.6):
            pass  # bo'shagach olinadi
    finally:
        other.close()


class FakeSoffice:
    """`subprocess.Popen` o'rnida: buyruqni yozadi, `--outdir` ga PDF qo'yadi yoki osiladi."""

    commands: list[list[str]] = []
    hang = False

    def __init__(self, command, **_kwargs):
        self.command, self.pid, self.returncode = command, 4242, 0
        FakeSoffice.commands.append(command)

    def communicate(self, timeout=None):
        if FakeSoffice.hang and timeout is not None:
            import subprocess

            raise subprocess.TimeoutExpired(self.command, timeout)
        outdir = Path(self.command[self.command.index("--outdir") + 1])
        (outdir / "deck.pdf").write_bytes(fake_pdf(1))
        return b"", b""


@pytest.fixture
def fake_soffice(monkeypatch):
    FakeSoffice.commands, FakeSoffice.hang = [], False
    monkeypatch.setattr(pptx_convert.shutil, "which", lambda _name: "/opt/soffice")
    monkeypatch.setattr(pptx_convert.subprocess, "Popen", FakeSoffice)
    return FakeSoffice


def test_each_conversion_has_own_profile_and_timeout(db, fake_soffice, monkeypatch, settings):
    settings.PPTX_CONVERT_TIMEOUT = 60
    assert pptx_convert.to_pdf(b"a").startswith(b"%PDF")
    assert pptx_convert.to_pdf(b"b").startswith(b"%PDF")
    profiles = [
        next(a for a in c if a.startswith("-env:UserInstallation=")) for c in fake_soffice.commands
    ]
    assert len(set(profiles)) == 2

    killed = []
    monkeypatch.setattr(pptx_convert, "_kill", lambda process: killed.append(process.pid))
    fake_soffice.hang = True
    with pytest.raises(pptx_convert.ConvertError) as timeout:
        pptx_convert.to_pdf(b"c")
    assert timeout.value.code == "convert_timeout" and killed == [4242]


# --- Kartadagi rasm ---


@pytest.mark.parametrize("kind", ["legacy", "design"])
def test_template_preview_is_drawn_from_first_slide_or_sample(
    subject, template_bytes, converter, django_capture_on_commit_callbacks, kind
):
    from apps.presentations.pptx_sample import build_design_template

    data = template_bytes if kind == "legacy" else build_design_template()
    editor = client_as("editor")
    with django_capture_on_commit_callbacks(execute=True):
        response = upload(editor, data)
    assert response.status_code == 201, response.data
    # Kartadagi rasm: avval shablonning o'z 1-slaydi (bu shablonlarda slayd yo'q — 0), so'ng
    # namuna titul slayd; `design` shablonda HTML temasi fonlari (titul, oddiy) ham.
    assert converter == ([0, 1] if kind == "legacy" else [0, 1, 2])
    template = PptxTemplate.objects.get()
    assert template.kind == kind and template.preview.endswith(".webp")
    listed = editor.get("/api/v1/admin/presentations/templates/").data[0]
    assert listed["preview_url"] and listed["preview_url"].endswith(".webp")

    old = template.preview
    with django_capture_on_commit_callbacks(execute=True):
        assert pptx_services.build_template_preview(template.pk)
    template.refresh_from_db()
    assert template.preview != old
    storage = pptx_services.covers_storage()
    assert not storage.exists(old) and storage.exists(template.preview)

    with django_capture_on_commit_callbacks(execute=True):
        pptx_services.delete_template(template)
    assert not storage.exists(template.preview)


def test_template_preview_failure_keeps_template(
    subject, template_bytes, monkeypatch, django_capture_on_commit_callbacks
):
    def broken(pptx: bytes) -> bytes:
        raise pptx_convert.ConvertError("convert_failed")

    monkeypatch.setattr(pptx_convert, "to_pdf", broken)
    with django_capture_on_commit_callbacks(execute=True):
        response = upload(client_as("editor"), template_bytes)
    assert response.status_code == 201
    assert response.data["preview_url"] is None
    assert PptxTemplate.objects.get().preview == ""


def test_template_preview_uses_first_page_of_template_file(
    subject, template_bytes, converter, monkeypatch, django_capture_on_commit_callbacks
):
    """Shablon faylida slayd bo'lsa, karta rasmi shu 1-slayddan (namuna chizilmaydi)."""
    from apps.presentations.tests.test_design_deck import canva_like

    with django_capture_on_commit_callbacks(execute=True):
        response = upload(client_as("editor"), canva_like())
    assert response.status_code == 201, response.data
    template = PptxTemplate.objects.get()
    assert template.preview.endswith(".webp")
    assert converter[0] == 3  # shablonning o'zi (3 slayd) — namuna emas
