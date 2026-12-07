import copy
import json
from pathlib import Path

import pytest
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.content.models import PdfBookChapter
from apps.content.tests.conftest import Catalog, clear_cache  # noqa: F401 — autouse fixture
from apps.core.tests.passwords import TEST_PASSWORD
from apps.presentations.models import Presentation, Status
from apps.presentations.services import clean_slides

SEEDS = Path(__file__).resolve().parents[1] / "seeds"
CONTRACTS = Path(__file__).resolve().parents[4] / "contracts" / "fixtures"


def sample(subject: str = "math") -> dict:
    return json.loads((SEEDS / f"{subject}.json").read_text(encoding="utf-8"))


def sample_slides(subject: str = "math") -> list[dict]:
    return copy.deepcopy(sample(subject)["slides"])


def contract(name: str) -> dict:
    return json.loads((CONTRACTS / name).read_text(encoding="utf-8"))


def client_as(role: str | None = None, email: str | None = None) -> APIClient:
    client = APIClient()
    if role:
        user = User.objects.create_user(
            email=email or f"{role}@example.com", password=TEST_PASSWORD
        )
        user.role = role
        user.save()
        client.force_authenticate(user)
        client.user = user
    return client


class Decks:
    def __init__(self, catalog: Catalog):
        self.catalog = catalog

    def chapter(self, status: str = "published", subject_slug: str = "algebra", title="Mavzu"):
        from apps.content.models import Subject

        subject = Subject.objects.filter(slug=subject_slug).first() or self.catalog.subject(
            subject_slug
        )
        book = self.catalog.pdf_book(subject, grade=9, status=status)
        return PdfBookChapter.objects.create(book=book, title=title, page=1)

    def deck(self, chapter=None, status=Status.PUBLISHED, slides=None, **over) -> Presentation:
        chapter = chapter or self.chapter()
        return Presentation.objects.create(
            chapter=chapter,
            title=over.pop("title", "Kvadrat tenglama"),
            slug=over.pop("slug", f"deck-{chapter.pk.hex[:8]}"),
            subject=over.pop("subject", "math"),
            grade=chapter.book.grade,
            topic=over.pop("topic", chapter.title),
            subject_slug=over.pop("subject_slug", chapter.book.subject.slug),
            status=status,
            slides=clean_slides(sample_slides() if slides is None else slides),
            **over,
        )


@pytest.fixture
def decks(db):
    return Decks(Catalog())
