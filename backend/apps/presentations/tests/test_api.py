import uuid
from datetime import timedelta

import pytest
from django.core.management import call_command
from django.test import override_settings
from django.utils import timezone

from apps.accounts.models import AuditLog
from apps.presentations.models import Presentation, PresentationProgress, Status

from .conftest import client_as, sample, sample_slides

pytestmark = pytest.mark.django_db

ROLES = (None, "student", "teacher", "editor", "admin")
ADMIN_URL = "/api/v1/admin/presentations/"


def topic_url(chapter_id) -> str:
    return f"/api/v1/topics/{chapter_id}/presentation/"


def progress_url(presentation_id) -> str:
    return f"/api/v1/me/presentation-progress/{presentation_id}/"


# --- Ochiq ko'rinish ---


def test_published_deck_visible_to_everyone(decks):
    deck = decks.deck()
    for role in ROLES:
        response = client_as(role, email=f"{role}-v@example.com").get(topic_url(deck.chapter_id))
        assert response.status_code == 200, role
        body = response.json()
        assert body["slide_count"] == 13
        assert body["theme"] == "math"
        assert body["slides"][0]["type"] == "title"
        assert body["book"]["slug"] == deck.chapter.book.slug


def test_published_response_is_publicly_cacheable(decks):
    deck = decks.deck()
    response = client_as().get(topic_url(deck.chapter_id))
    assert response["Cache-Control"] == "public, max-age=60"


@pytest.mark.parametrize(
    ("role", "visible"),
    [(None, False), ("student", False), ("teacher", False), ("editor", True), ("admin", True)],
)
def test_draft_deck_only_for_staff(decks, role, visible):
    deck = decks.deck(status=Status.DRAFT)
    response = client_as(role).get(topic_url(deck.chapter_id))
    assert response.status_code == (200 if visible else 404)
    if visible:
        assert response["Cache-Control"] == "private, no-store"


def test_deck_in_draft_book_hidden_from_students(decks):
    deck = decks.deck(chapter=decks.chapter(status="draft"))
    assert client_as("student").get(topic_url(deck.chapter_id)).status_code == 404
    assert client_as("editor").get(topic_url(deck.chapter_id)).status_code == 200


def test_unknown_topic_404(decks):
    assert client_as().get(topic_url(uuid.uuid4())).status_code == 404


# --- Admin ruxsatlari ---


@pytest.mark.parametrize(
    ("role", "allowed"),
    [(None, False), ("student", False), ("teacher", False), ("editor", True), ("admin", True)],
)
def test_admin_permissions(decks, role, allowed):
    deck = decks.deck()
    client = client_as(role)
    expected_denied = 401 if role is None else 403
    for response in (
        client.get(ADMIN_URL),
        client.get(f"{ADMIN_URL}{deck.pk}/"),
        client.patch(f"{ADMIN_URL}{deck.pk}/", {"title": "Yangi"}, format="json"),
        client.post(f"{ADMIN_URL}{deck.pk}/publish/"),
        client.post(f"{ADMIN_URL}import/", {"deck": sample()}, format="json"),
        client.get(f"{ADMIN_URL}{deck.pk}/export/"),
        client.get(f"{ADMIN_URL}samples/math/"),
    ):
        assert response.status_code == (200 if allowed else expected_denied), response.request


def test_delete_and_unpublish_admin_only(decks):
    deck = decks.deck()
    editor = client_as("editor")
    assert editor.post(f"{ADMIN_URL}{deck.pk}/unpublish/").status_code == 403
    assert editor.delete(f"{ADMIN_URL}{deck.pk}/").status_code == 403
    admin = client_as("admin")
    assert admin.post(f"{ADMIN_URL}{deck.pk}/unpublish/").json()["status"] == "draft"
    assert admin.delete(f"{ADMIN_URL}{deck.pk}/").status_code == 204
    assert not Presentation.objects.filter(pk=deck.pk).exists()


# --- Yaratish, tahrir, nashr ---


def test_create_draft_and_publish(decks):
    chapter = decks.chapter(subject_slug="biologiya")
    editor = client_as("editor")
    response = editor.post(
        ADMIN_URL,
        {"chapter_id": str(chapter.pk), "title": "Hujayra", "slides": sample_slides("bio")[:3]},
        format="json",
    )
    assert response.status_code == 201, response.json()
    body = response.json()
    assert body["status"] == "draft"
    assert body["base_theme"] == "bio"  # tema kitob fanidan
    assert body["subject"] == "biologiya"  # fan slug'i
    assert body["topic"] == chapter.title
    assert body["slide_count"] == 3
    assert AuditLog.objects.filter(target_type="presentation", action="create").exists()

    publish = editor.post(f"{ADMIN_URL}{body['id']}/publish/")
    assert publish.status_code == 400
    assert "deck_too_short" in publish.json()["details"]["slides"]

    editor.patch(f"{ADMIN_URL}{body['id']}/", {"slides": sample_slides("bio")}, format="json")
    published = editor.post(f"{ADMIN_URL}{body['id']}/publish/")
    assert published.status_code == 200
    assert published.json()["status"] == "published"
    assert published.json()["published_at"]


def test_one_presentation_per_chapter(decks):
    deck = decks.deck()
    response = client_as("editor").post(
        ADMIN_URL, {"chapter_id": str(deck.chapter_id), "title": "Ikkinchi"}, format="json"
    )
    assert response.status_code == 409
    assert response.json()["code"] == "presentation_exists"


def test_create_unknown_chapter(decks):
    response = client_as("editor").post(
        ADMIN_URL, {"chapter_id": str(uuid.uuid4()), "title": "X"}, format="json"
    )
    assert response.status_code == 400
    assert response.json()["details"] == {"chapter_id": ["not_found"]}


def test_patch_errors_have_slide_field_paths(decks):
    deck = decks.deck(status=Status.DRAFT)
    slides = sample_slides()
    slides[10]["questions"][0]["options"] = ["faqat bitta"]
    response = client_as("editor").patch(
        f"{ADMIN_URL}{deck.pk}/", {"slides": slides}, format="json"
    )
    assert response.status_code == 400
    assert response.json() == {
        "code": "validation_error",
        "message": "Validation failed.",
        "details": {"slides.10.questions.0.options": ["too_few"]},
    }


def test_published_deck_cannot_be_broken_by_patch(decks):
    deck = decks.deck()
    response = client_as("editor").patch(
        f"{ADMIN_URL}{deck.pk}/", {"slides": sample_slides()[:-1]}, format="json"
    )
    assert response.status_code == 400
    assert "slides.11.type" in response.json()["details"]
    deck.refresh_from_db()
    assert len(deck.slides) == 13


def test_patch_strips_html(decks):
    deck = decks.deck(status=Status.DRAFT)
    slides = sample_slides()
    slides[0]["title"] = '<span style="x">Kvadrat</span> tenglama'
    response = client_as("editor").patch(
        f"{ADMIN_URL}{deck.pk}/", {"slides": slides}, format="json"
    )
    assert response.status_code == 200
    assert response.json()["slides"][0]["title"] == "Kvadrat tenglama"


def test_admin_list_filters(decks):
    decks.deck(title="Kvadrat tenglama")
    decks.deck(status=Status.DRAFT, title="Hujayra", subject="bio")
    editor = client_as("editor")
    assert editor.get(ADMIN_URL).json()["count"] == 2
    assert [d["title"] for d in editor.get(f"{ADMIN_URL}?status=draft").json()["results"]] == [
        "Hujayra"
    ]
    assert editor.get(f"{ADMIN_URL}?theme=math").json()["count"] == 1
    assert editor.get(f"{ADMIN_URL}?subject=algebra").json()["count"] == 2
    assert editor.get(f"{ADMIN_URL}?source=template").json()["count"] == 2
    assert editor.get(f"{ADMIN_URL}?source=json").json()["count"] == 0
    assert editor.get(f"{ADMIN_URL}?q=hujay").json()["count"] == 1


def test_admin_list_filters_by_book(decks):
    algebra = decks.deck(title="Kvadrat tenglama")
    bio = decks.deck(chapter=decks.chapter(subject_slug="biologiya"), title="Hujayra")
    editor = client_as("editor")

    def titles(query):
        return [d["title"] for d in editor.get(f"{ADMIN_URL}?{query}").json()["results"]]

    assert titles("subject=biologiya") == ["Hujayra"]
    assert titles(f"book={algebra.chapter.book_id}") == ["Kvadrat tenglama"]
    assert sorted(titles("grade=9")) == ["Hujayra", "Kvadrat tenglama"]
    assert titles("grade=5") == []
    assert editor.get(f"{ADMIN_URL}?grade=12").status_code == 400
    assert bio.chapter.book.grade == 9


# --- Import / eksport ---


def test_import_preview_does_not_save(decks):
    before = Presentation.objects.count()
    response = client_as("editor").post(f"{ADMIN_URL}import/", {"deck": sample()}, format="json")
    body = response.json()
    assert response.status_code == 200
    assert body["valid"] is True
    assert body["slide_count"] == 13
    assert body["title"] == "Kvadrat tenglama"
    assert Presentation.objects.count() == before


def test_import_preview_reports_errors(decks):
    deck = sample()
    deck["slides"] = deck["slides"][:11]
    deck["subject"] = "kimyo"
    body = client_as("editor").post(f"{ADMIN_URL}import/", {"deck": deck}, format="json").json()
    assert body["valid"] is False
    assert body["errors"]["slides"] == ["deck_too_short"]
    assert body["errors"]["subject"] == ["invalid_choice"]


def test_import_accepts_bare_slide_list(decks):
    body = (
        client_as("editor")
        .post(f"{ADMIN_URL}import/", {"deck": sample_slides("geo")}, format="json")
        .json()
    )
    assert body["valid"] is True
    assert body["subject"] is None


def test_export_round_trip(decks):
    deck = decks.deck()
    editor = client_as("editor")
    exported = editor.get(f"{ADMIN_URL}{deck.pk}/export/").json()
    assert exported["format"] == "darslik365.presentation"
    assert exported["version"] == 1
    preview = editor.post(f"{ADMIN_URL}import/", {"deck": exported}, format="json").json()
    assert preview["valid"] is True
    assert preview["slides"] == deck.slides


def test_sample_endpoint(decks):
    editor = client_as("editor")
    assert len(editor.get(f"{ADMIN_URL}samples/tarix/").json()["slides"]) == 13
    assert editor.get(f"{ADMIN_URL}samples/kimyo/").status_code == 404


# --- O'quvchi jarayoni ---


def _put(client, deck, **over):
    payload = {"last_slide": 3, "completed_slides": ["kirish", "belgilar"], "quiz_scores": {}}
    payload.update(over)
    return client.put(progress_url(deck.pk), payload, format="json")


def test_progress_requires_login(decks):
    deck = decks.deck()
    assert client_as().get(progress_url(deck.pk)).status_code == 401
    assert _put(client_as(), deck).status_code == 401


def test_progress_round_trip_and_is_per_user(decks):
    deck = decks.deck()
    alice = client_as("student", email="alice@example.com")
    bob = client_as("student", email="bob@example.com")
    assert alice.get(progress_url(deck.pk)).status_code == 404

    response = _put(alice, deck, quiz_scores={"test": {"score": 2, "total": 3}})
    assert response.status_code == 200
    body = alice.get(progress_url(deck.pk)).json()
    assert body["last_slide"] == 3
    assert body["completed_slides"] == ["kirish", "belgilar"]
    assert body["quiz_scores"] == {"test": {"score": 2, "total": 3}}
    assert bob.get(progress_url(deck.pk)).status_code == 404
    assert PresentationProgress.objects.count() == 1


def test_progress_newer_client_time_wins(decks):
    deck = decks.deck()
    client = client_as("student")
    now = timezone.now()
    _put(client, deck, last_slide=5, updated_at=(now - timedelta(minutes=1)).isoformat())
    _put(client, deck, last_slide=2, updated_at=(now - timedelta(minutes=5)).isoformat())
    assert client.get(progress_url(deck.pk)).json()["last_slide"] == 5
    _put(client, deck, last_slide=7, updated_at=now.isoformat())
    assert client.get(progress_url(deck.pk)).json()["last_slide"] == 7


def test_progress_drops_unknown_ids_and_clamps(decks):
    deck = decks.deck()
    client = client_as("student")
    body = _put(
        client,
        deck,
        last_slide=99,
        completed_slides=["kirish", "yoq", "kirish"],
        quiz_scores={"test": {"score": 9, "total": 3}, "parabola": {"score": 1, "total": 1}},
    ).json()
    assert body["last_slide"] == 12
    assert body["completed_slides"] == ["kirish"]
    assert body["quiz_scores"] == {"test": {"score": 3, "total": 3}}


def test_progress_on_draft_deck_404_for_student(decks):
    deck = decks.deck(status=Status.DRAFT)
    assert _put(client_as("student"), deck).status_code == 404


# --- Seed buyrug'i ---


@override_settings(DEBUG=True)
def test_seed_presentations_command(decks):
    chapter = decks.chapter(subject_slug="algebra")
    call_command("seed_presentations", "--subject", "math", "--chapter", str(chapter.pk))
    deck = Presentation.objects.get(chapter=chapter)
    assert deck.status == Status.PUBLISHED
    assert len(deck.slides) == 13
    # Idempotent: ikkinchi marta tegilmaydi.
    call_command("seed_presentations", "--subject", "math", "--chapter", str(chapter.pk))
    assert Presentation.objects.filter(chapter=chapter).count() == 1


@override_settings(DEBUG=True)
def test_seed_presentations_auto_attaches_by_subject(decks):
    decks.chapter(subject_slug="tarix")
    call_command("seed_presentations", "--subject", "tarix")
    deck = Presentation.objects.get()
    assert deck.chapter.title == "Amir Temur va Temuriylar davlati"
    assert deck.subject == "tarix"


def test_delete_account_removes_progress_and_export_includes_it(decks):
    from apps.accounts import services as account_services
    from apps.accounts.serializers import ExportSerializer

    deck = decks.deck()
    client = client_as("student")
    _put(client, deck)
    exported = ExportSerializer(account_services.export_data(client.user)).data
    assert exported["learning"]["presentation_progress"][0]["last_slide"] == 3
    account_services.delete_account(client.user)
    assert not PresentationProgress.objects.exists()
