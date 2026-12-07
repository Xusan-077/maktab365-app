"""PPTX shablonli (JSON) va PDF taqdimotlar: validatsiya kontrakti, API, ochiq ko'rinish."""

import copy
import json
from pathlib import Path

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile

from apps.content.models import Subject
from apps.presentations import backfill, pptx_services
from apps.presentations.deck_rules import validate_deck
from apps.presentations.models import PptxTemplate, Presentation, Source, Status
from apps.presentations.pptx_sample import build_template

from .conftest import client_as, contract

SAMPLE = Path(__file__).resolve().parents[4] / "frontend/src/lib/template-decks/sample.json"
RULE_CASES = contract("template-deck-rules.json")["cases"]


def sample() -> dict:
    return json.loads(SAMPLE.read_text(encoding="utf-8"))


@pytest.mark.parametrize("case", RULE_CASES, ids=[case["name"] for case in RULE_CASES])
def test_rules_contract(case):
    slides, errors = validate_deck(copy.deepcopy(case["deck"]))
    assert errors == case["errors"]
    if case.get("no_html"):
        assert "<" not in json.dumps(slides)


def test_sample_is_valid_and_complete():
    slides, errors = validate_deck(sample())
    assert errors == {}
    assert len(slides) == 12
    assert {slide["type"] for slide in slides} == {
        "title", "plan", "definition", "points", "facts", "table", "quiz", "summary"
    }  # fmt: skip
    assert max(len(s["items"]) for s in slides if s["type"] == "points") == 7


@pytest.fixture
def subject(db):
    subject = Subject.objects.create(slug="geografiya", title={"uz": "Geografiya"}, order=1)
    pptx_services.create_template(
        None,
        name="Geografiya",
        subject=subject.slug,
        upload=SimpleUploadedFile("shablon.pptx", build_template()),
    )
    return subject


def payload(**over) -> dict:
    """`None` qiymatli kalit yuborilmaydi (maydonni olib tashlash uchun)."""
    data = {
        "subject": "geografiya",
        "grade": 9,
        "topic": "Okeanlar va dengizlar",
        "source": "json",
        "pptx_template": str(PptxTemplate.objects.get().pk),
        "deck": sample(),
        **over,
    }
    return {key: value for key, value in data.items() if value is not None}


def create(client, **over):
    return client.post("/api/v1/admin/presentations/", payload(**over), format="json")


def rendered(deck_id) -> None:
    """Fonda tayyorlangan PDF'ni taqlid qiladi (testda konvertor ishlamaydi)."""
    Presentation.objects.filter(pk=deck_id).update(pdf_file="presentations/x/a.pdf", page_count=12)


def test_create_json_deck_is_public(subject):
    editor = client_as("editor")
    response = create(editor)
    assert response.status_code == 201, response.data
    assert response.data["slide_count"] == 12
    deck_id = response.data["id"]
    guest = client_as()
    # PDF tayyor bo'lmaguncha saytda ko'rinmaydi.
    assert guest.get(f"/api/v1/presentations/{deck_id}/").status_code == 404
    rendered(deck_id)

    public = guest.get(f"/api/v1/presentations/{deck_id}/")
    assert public.status_code == 200
    assert public.data["slides"] == []  # JSON taqdimot tayyor PDF orqali ko'rinadi
    assert public.data["pdf_url"]
    assert public.data["book"] is None
    admin = editor.get(f"/api/v1/admin/presentations/{deck_id}/").data
    assert admin["deck_slides"][0]["type"] == "title"
    assert public.data["subject_title"] == {"uz": "Geografiya"}
    listing = guest.get("/api/v1/presentations/?grade=9&subject=geografiya")
    assert [row["id"] for row in listing.data["results"]] == [deck_id]
    assert "slides" not in listing.data["results"][0]
    assert guest.get("/api/v1/presentations/?grade=8").data["count"] == 0
    facets = guest.get("/api/v1/presentations/facets/").data
    assert facets["grades"] == [{"grade": 9, "count": 1}]
    assert facets["subjects"][0]["slug"] == "geografiya"


def test_create_rejects_invalid_deck_with_paths(subject):
    deck = sample()
    deck["slides"][6]["items"] = deck["slides"][6]["items"] * 2
    response = create(client_as("editor"), deck=deck)
    assert response.status_code == 400
    assert response.data["details"]["slides.6.items"] == ["too_many"]
    assert Presentation.objects.count() == 0


def test_create_rejects_unknown_subject_and_template(subject):
    editor = client_as("editor")
    assert create(editor, subject="yoq").data["details"]["subject"] == ["not_found"]
    unknown = create(editor, pptx_template="00000000-0000-4000-8000-000000000000")
    assert unknown.data["details"]["pptx_template"] == ["unknown_template"]
    missing = create(editor, pptx_template=None)
    assert missing.status_code == 400 and "pptx_template" in missing.data["details"]
    # Kod shablonlari olib tashlangan: `template_id` e'tiborsiz, PPTX shablon baribir shart.
    payload_without = {key: value for key, value in payload().items() if key != "pptx_template"}
    legacy = editor.post(
        "/api/v1/admin/presentations/",
        {**payload_without, "template_id": "geografiya"},
        format="json",
    )
    assert legacy.data["details"]["pptx_template"] == ["required"]


def test_validate_endpoint_does_not_save(subject):
    editor = client_as("editor")
    ok = editor.post("/api/v1/admin/presentations/validate/", {"deck": sample()}, format="json")
    assert ok.data["valid"] is True and ok.data["slide_count"] == 12
    bad = editor.post(
        "/api/v1/admin/presentations/validate/", {"deck": {"slides": []}}, format="json"
    )
    assert bad.status_code == 200 and bad.data["valid"] is False
    assert bad.data["errors"] == {"slides": ["too_few"]}
    assert Presentation.objects.count() == 0


def test_admin_permissions(subject):
    editor = client_as("editor")
    assert create(client_as()).status_code in (401, 403)
    assert create(client_as("student")).status_code == 403
    deck_id = create(editor).data["id"]
    rendered(deck_id)
    assert editor.delete(f"/api/v1/admin/presentations/{deck_id}/").status_code == 403
    assert client_as("admin").delete(f"/api/v1/admin/presentations/{deck_id}/").status_code == 204
    assert client_as().get(f"/api/v1/presentations/{deck_id}/").status_code == 404


def test_patch_replaces_json_and_revalidates(subject):
    editor = client_as("editor")
    deck_id = create(editor).data["id"]
    url = f"/api/v1/admin/presentations/{deck_id}/"
    changed = sample()
    changed["slides"][0]["title"] = "Yangi sarlavha"
    response = editor.patch(url, {"deck": changed, "topic": "Yangi mavzu"}, format="json")
    assert response.status_code == 200
    assert response.data["topic"] == "Yangi mavzu"
    assert response.data["deck_slides"][0]["title"] == "Yangi sarlavha"
    broken = editor.patch(url, {"deck": {"slides": []}}, format="json")
    assert broken.status_code == 400
    assert Presentation.objects.get(pk=deck_id).slides[0]["title"] == "Yangi sarlavha"


def test_pdf_deck_hidden_until_file_uploaded(subject):
    editor = client_as("editor")
    response = editor.post(
        "/api/v1/admin/presentations/",
        {"subject": "geografiya", "grade": 9, "topic": "PDF mavzu", "source": "pdf"},
        format="json",
    )
    assert response.status_code == 201, response.data
    deck_id = response.data["id"]
    guest = client_as()
    assert guest.get(f"/api/v1/presentations/{deck_id}/").status_code == 404
    assert guest.get("/api/v1/presentations/").data["count"] == 0
    Presentation.objects.filter(pk=deck_id).update(pdf_file="presentations/x/a.pdf", page_count=5)
    assert guest.get(f"/api/v1/presentations/{deck_id}/").data["slide_count"] == 5


def test_unpublish_hides_deck_and_is_admin_only(subject):
    editor = client_as("editor")
    deck_id = create(editor).data["id"]
    rendered(deck_id)
    assert client_as().get(f"/api/v1/presentations/{deck_id}/").status_code == 200
    assert editor.post(f"/api/v1/admin/presentations/{deck_id}/unpublish/").status_code == 403
    assert (
        client_as("admin").post(f"/api/v1/admin/presentations/{deck_id}/unpublish/").status_code
        == 200
    )
    assert client_as().get(f"/api/v1/presentations/{deck_id}/").status_code == 404
    again = editor.post(f"/api/v1/admin/presentations/{deck_id}/publish/")
    assert again.data["status"] == Status.PUBLISHED


def test_one_api_lists_every_source(subject, decks):
    """Barcha manbalar bitta API'da: admin ro'yxati, ochiq katalog va sahifa."""
    old = decks.deck()  # mundarijaga bog'langan, source=template
    editor = client_as("editor")
    deck_id = create(editor).data["id"]  # erkin mavzu, source=json
    rendered(deck_id)

    admin = editor.get("/api/v1/admin/presentations/").data
    assert {row["source"] for row in admin["results"]} == {"template", "json"}
    assert editor.get(f"/api/v1/admin/presentations/{old.id}/").status_code == 200

    guest = client_as()
    catalog = guest.get("/api/v1/presentations/").data
    assert {row["id"] for row in catalog["results"]} == {str(old.id), deck_id}
    by_id = {row["id"]: row for row in catalog["results"]}
    assert by_id[str(old.id)]["book"]["subject"]["slug"] == "algebra"
    assert by_id[deck_id]["book"] is None
    assert by_id[deck_id]["subject_title"] == {"uz": "Geografiya"}
    assert guest.get("/api/v1/presentations/facets/").data["total"] == 2
    assert guest.get(f"/api/v1/presentations/{old.id}/").data["slides"]


def test_json_deck_without_rendered_pdf_cannot_be_seen(subject):
    editor = client_as("editor")
    create(editor)
    assert client_as().get("/api/v1/presentations/").data["count"] == 0
    assert editor.get("/api/v1/admin/presentations/").data["count"] == 1
    assert Presentation.objects.filter(source=Source.JSON).count() == 1


def test_backfill_report_counts_blank_fields():
    rows = [
        ("pdf", "Mavzu", "algebra", 9),
        ("pdf", "", "algebra", 9),
        ("template", "Mavzu", None, 7),
    ]
    data = backfill.report(rows)
    assert data["by_source"] == {"pdf": 2, "template": 1}
    assert data["filled"]["pdf"] == 1
    assert data["blank_fields"][("pdf", "topic")] == 1
    assert data["blank_fields"][("template", "subject")] == 1


def test_create_deck_on_chapter_takes_meta_from_book(subject, decks):
    chapter = decks.chapter(subject_slug="geografiya", title="Materiklar")
    editor = client_as("editor")
    response = create(editor, subject=None, grade=None, topic=None, chapter_id=str(chapter.pk))
    assert response.status_code == 201, response.data
    data = response.data
    assert (data["subject"], data["grade"], data["topic"]) == ("geografiya", 9, "Materiklar")
    assert data["chapter"]["id"] == chapter.pk
    assert data["chapter"]["book_id"] == chapter.book_id
    assert data["chapter"]["grade"] == 9
    # Admin ro'yxatida ko'rinadi; bitta mavzuga ikkinchi taqdimot — 409.
    assert editor.get("/api/v1/admin/presentations/").data["count"] == 1
    by_book = editor.get(f"/api/v1/admin/presentations/?book={chapter.book_id}").data
    assert [row["chapter"]["id"] for row in by_book["results"]] == [chapter.pk]
    other = decks.chapter(subject_slug="geografiya")
    assert editor.get(f"/api/v1/admin/presentations/?book={other.book_id}").data["count"] == 0
    again = create(editor, subject=None, grade=None, topic=None, chapter_id=str(chapter.pk))
    assert again.status_code == 409
    assert again.data["code"] == "presentation_exists"


def test_chapter_deck_shows_in_textbook_topic_after_render(subject, decks):
    chapter = decks.chapter(subject_slug="geografiya", title="Materiklar")
    editor = client_as("editor")
    deck_id = create(editor, chapter_id=str(chapter.pk)).data["id"]
    url = f"/api/v1/topics/{chapter.pk}/presentation/"
    guest = client_as()
    assert guest.get(url).status_code == 404  # PDF hali tayyor emas
    rendered(deck_id)
    response = guest.get(url)
    assert response.status_code == 200
    assert response.data["id"] == deck_id
    assert response.data["pdf_url"]


def test_create_without_chapter_requires_meta(subject):
    response = create(client_as("editor"), subject=None, grade=None, topic=None)
    assert response.status_code == 400
    assert set(response.data["details"]) >= {"subject", "grade", "topic"}


def test_patch_moves_deck_to_another_chapter(subject, decks):
    first = decks.chapter(subject_slug="geografiya", title="Materiklar")
    second = decks.chapter(subject_slug="geografiya", title="Okeanlar")
    taken = decks.chapter(subject_slug="geografiya", title="Band")
    editor = client_as("editor")
    deck_id = create(editor, chapter_id=str(first.pk)).data["id"]
    create(editor, chapter_id=str(taken.pk))
    url = f"/api/v1/admin/presentations/{deck_id}/"
    moved = editor.patch(url, {"chapter_id": str(second.pk)}, format="json")
    assert moved.status_code == 200, moved.data
    assert (moved.data["topic"], moved.data["chapter"]["id"]) == ("Okeanlar", second.pk)
    conflict = editor.patch(url, {"chapter_id": str(taken.pk)}, format="json")
    assert conflict.status_code == 409
    missing = editor.patch(
        url, {"chapter_id": "00000000-0000-4000-8000-000000000000"}, format="json"
    )
    assert missing.status_code == 400
