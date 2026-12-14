"""Mavzular holati: o'qilganlari va test natijalari (`me/topic-progress/`)."""

import uuid

import pytest
from rest_framework.test import APIClient

from apps.content.models import PdfBookChapter
from apps.learning.models import TopicProgress

from .conftest import Catalog

pytestmark = pytest.mark.django_db

URL = "/api/v1/me/topic-progress/"


@pytest.fixture
def catalog(db):
    return Catalog()


@pytest.fixture
def book(catalog):
    return catalog.pdf_book(catalog.subject("algebra"), 9, pages=20)


@pytest.fixture
def topics(book):
    return [
        PdfBookChapter.objects.create(book=book, title=f"Mavzu {n}", page=n, order=n)
        for n in (1, 2)
    ]


def test_requires_login(book):
    assert APIClient().get(URL, {"book": str(book.pk)}).status_code == 401
    assert APIClient().post(URL, {"chapter_ids": []}, format="json").status_code == 401


def test_post_is_idempotent_and_listed_per_book(api, book, topics):
    body = {"chapter_ids": [str(topics[0].pk)]}

    assert api.post(URL, body, format="json").status_code == 204
    assert api.post(URL, body, format="json").status_code == 204

    assert TopicProgress.objects.count() == 1
    body = api.get(URL, {"book": str(book.pk)}).json()
    assert body["chapter_ids"] == [str(topics[0].pk)]
    assert body["topics"][0]["chapter_id"] == str(topics[0].pk)
    assert body["topics"][0]["read_at"] is not None
    assert body["topics"][0]["best_score"] is None


def test_progress_is_private_to_the_user(api, other_api, book, topics):
    api.post(URL, {"chapter_ids": [str(topics[0].pk)]}, format="json")

    assert other_api.get(URL, {"book": str(book.pk)}).json() == {"chapter_ids": [], "topics": []}


def test_unknown_and_hidden_topics_are_ignored(api, catalog, book):
    draft = catalog.pdf_book(book.subject, 9, "draft")
    hidden = PdfBookChapter.objects.create(book=draft, title="Yashirin", page=1)

    response = api.post(URL, {"chapter_ids": [str(hidden.pk), str(uuid.uuid4())]}, format="json")

    assert response.status_code == 204
    assert TopicProgress.objects.count() == 0


def test_book_parameter_is_required(api):
    assert api.get(URL).status_code == 400
    assert api.get(URL, {"book": "x"}).status_code == 400
