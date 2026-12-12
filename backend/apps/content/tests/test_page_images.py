"""Bet rasmlari: aylantirish, davom ettirish, yopiq kitoblar va fayl almashishi."""

import io
import json
from types import SimpleNamespace

import pytest
from django.core.files.base import ContentFile
from django.core.files.storage import default_storage
from django.core.management import call_command

from apps.content import page_images, page_render, pdf_services, tasks
from apps.content.models import PagesStatus, PdfBook
from apps.content.storage import covers_storage

from .test_page_render import text_pdf


@pytest.fixture(autouse=True)
def local_storage(settings, tmp_path):
    settings.MEDIA_ROOT = tmp_path


@pytest.fixture
def book(catalog):
    key = default_storage.save("pdf-books/a.pdf", ContentFile(text_pdf(pages=3)))
    return catalog.pdf_book(catalog.subject("algebra"), 9, file=key, pages=3)


@pytest.fixture
def rendered_indexes(monkeypatch):
    """Haqiqatda chizilgan betlar ro'yxati."""
    calls = []
    real = page_render.render_page

    def spy(document, index):
        calls.append(index)
        return real(document, index)

    monkeypatch.setattr(page_render, "render_page", spy)
    return calls


def fresh(book) -> PdfBook:
    return PdfBook.objects.get(pk=book.pk)


def files(book, version) -> set[str]:
    try:
        return set(covers_storage().listdir(f"pages/{book.pk}/{version}/")[1])
    except FileNotFoundError:
        return set()


def render(book, force=False, limit=page_images.BATCH) -> str:
    version = page_images.start(book, force)
    while page_images.run_batch(book.pk, version, limit=limit):
        pass
    return version


def test_run_writes_all_pages_and_publishes_version(book):
    version = render(book)

    saved = fresh(book)
    assert (saved.pages_status, saved.pages_version, saved.pages_done) == ("done", version, 3)
    assert saved.pages_pending_version == ""
    assert saved.page_aspects == [1.3333] * 3
    assert files(book, version) == {
        f"{n}{suffix}" for n in (1, 2, 3) for suffix in (".json", "-480.webp", "-1200.webp")
    }
    with covers_storage().open(f"pages/{book.pk}/{version}/1.json") as handle:
        assert json.load(handle)["items"][0][0] == "Kvadrat tenglama"
    info = page_images.public_info(saved)
    assert info["base_url"].endswith(f"pages/{book.pk}/{version}/")
    assert info["aspects"] == [1.3333] * 3


def test_resume_skips_existing_pages(book, rendered_indexes):
    version = page_images.start(book)
    assert page_images.run_batch(book.pk, version, limit=1) is True
    assert fresh(book).pages_done == 1
    PdfBook.objects.filter(pk=book.pk).update(pages_updated_at=None)  # worker o'chib qolgan

    assert page_images.start(fresh(book)) == version
    assert page_images.run_batch(book.pk, version) is False

    assert rendered_indexes == [0, 1, 2]


def test_download_disabled_is_not_converted(book):
    PdfBook.objects.filter(pk=book.pk).update(allow_download=False)

    assert page_images.start(fresh(book)) is None
    assert not covers_storage().exists(f"pages/{book.pk}")


def test_disabling_download_deletes_images(book, django_capture_on_commit_callbacks):
    version = render(book)
    saved = fresh(book)

    with django_capture_on_commit_callbacks(execute=True):
        saved.allow_download = False
        saved.save()

    assert files(book, version) == set()
    assert fresh(book).pages_status == PagesStatus.NONE
    assert page_images.public_info(fresh(book)) is None


def test_file_replaced_mid_run_publishes_nothing(
    book, monkeypatch, django_capture_on_commit_callbacks
):
    real = page_render.aspect_of

    def replace_then_measure(document, index):
        PdfBook.objects.filter(pk=book.pk).update(file="pdf-books/other.pdf")
        return real(document, index)

    monkeypatch.setattr(page_render, "aspect_of", replace_then_measure)

    with django_capture_on_commit_callbacks(execute=True):
        version = render(book)

    assert fresh(book).pages_version == ""
    assert files(book, version) == set()


def test_force_keeps_old_version_until_new_one_is_done(book, django_capture_on_commit_callbacks):
    old = render(book)

    with django_capture_on_commit_callbacks(execute=True):
        new = page_images.start(fresh(book), force=True)
        page_images.run_batch(book.pk, new, limit=1)
        assert fresh(book).pages_version == old
        while page_images.run_batch(book.pk, new):
            pass

    assert new != old
    assert fresh(book).pages_version == new
    assert files(book, old) == set()


def test_remote_without_public_bucket_fails(book, settings):
    settings.AWS_STORAGE_BUCKET_NAME = "private"
    version = page_images.start(book)

    assert page_images.run_batch(book.pk, version) is False
    assert fresh(book).pages_error == "no_public_storage"


def test_broken_pdf_is_marked_failed(book):
    PdfBook.objects.filter(pk=book.pk).update(
        file=default_storage.save("pdf-books/broken.pdf", ContentFile(b"%PDF-1.7 nope"))
    )

    render(fresh(book))

    assert (fresh(book).pages_status, fresh(book).pages_error) == ("failed", "render_failed")


def test_prepare_task_queues_render(book, django_capture_on_commit_callbacks):
    with django_capture_on_commit_callbacks(execute=True):
        tasks.prepare_pdf_files(str(book.pk))

    assert fresh(book).pages_status == PagesStatus.DONE


def test_replacing_file_discards_images(book, django_capture_on_commit_callbacks):
    version = render(book)
    key = default_storage.save("pdf-books/new.pdf", ContentFile(text_pdf(pages=2)))

    with django_capture_on_commit_callbacks(execute=False) as callbacks:
        pdf_services.activate(fresh(book), key)

    assert fresh(book).pages_status == PagesStatus.NONE
    for callback in callbacks:
        callback()
    assert files(book, version) == set()


def test_deleting_book_removes_images(book):
    version = render(book)

    pdf_services.delete_book(fresh(book))

    assert files(book, version) == set()


def test_command_converts_one_book_and_skips_it_next_time(book, rendered_indexes):
    out = io.StringIO()
    call_command("render_pages", "--book", book.slug, stdout=out)
    call_command("render_pages", "--book", book.slug, stdout=out)

    assert f"tayyor: {book.slug} (3 bet)" in out.getvalue()
    assert rendered_indexes == [0, 1, 2]


def test_disabling_download_mid_run_leaves_nothing_public(
    book, monkeypatch, django_capture_on_commit_callbacks
):
    real = page_render.render_page

    def close_while_rendering(document, index):
        if index == 1:
            saved = fresh(book)
            saved.allow_download = False
            with django_capture_on_commit_callbacks(execute=True):
                saved.save()
        return real(document, index)

    monkeypatch.setattr(page_render, "render_page", close_while_rendering)

    version = render(book)

    assert files(book, version) == set()
    assert fresh(book).pages_status == PagesStatus.NONE


def test_failed_removal_is_retried(book, monkeypatch, django_capture_on_commit_callbacks):
    version = render(book)
    real = page_images.remove_versions
    attempts = []

    def fail_once(book_id, versions):
        attempts.append(versions)
        if len(attempts) == 1:
            raise OSError("storage down")
        real(book_id, versions)

    monkeypatch.setattr(page_images, "remove_versions", fail_once)
    saved = fresh(book)

    with django_capture_on_commit_callbacks(execute=True):
        saved.allow_download = False
        saved.save()

    assert len(attempts) == 2
    assert files(book, version) == set()


def test_upload_queues_render_without_default_worker(
    book, monkeypatch, django_capture_on_commit_callbacks
):
    """Prod'da faqat `pages` workeri bor: yuklash `prepare_pdf_files` ga bog'liq bo'lmasin."""
    monkeypatch.setattr(tasks.prepare_pdf_files, "delay", lambda *args: None)
    key = default_storage.save("pdf-books/new.pdf", ContentFile(text_pdf(pages=2)))

    with django_capture_on_commit_callbacks(execute=True):
        pdf_services.activate(fresh(book), key)

    assert (fresh(book).pages_status, fresh(book).pages_done) == ("done", 2)


def test_pages_tasks_go_to_pages_queue(settings):
    for task in (tasks.render_pdf_pages, tasks.remove_page_images):
        assert settings.CELERY_TASK_ROUTES[task.name] == {"queue": "pages"}


def test_draft_book_is_never_rendered(book, rendered_indexes):
    PdfBook.objects.filter(pk=book.pk).update(status="draft")

    assert page_images.start(fresh(book), force=True) is None
    call_command("render_pages")

    assert rendered_indexes == []


def test_publishing_queues_render_and_unpublishing_removes_images(
    book, django_capture_on_commit_callbacks
):
    PdfBook.objects.filter(pk=book.pk).update(status="draft")
    admin = SimpleNamespace(role="admin")

    with django_capture_on_commit_callbacks(execute=True):
        pdf_services.transition_pdf_book(fresh(book), "published", admin)
    version = fresh(book).pages_version
    assert version and files(book, version)

    with django_capture_on_commit_callbacks(execute=True):
        pdf_services.transition_pdf_book(fresh(book), "draft", admin)

    assert (fresh(book).pages_status, fresh(book).pages_version) == ("none", "")
    assert files(book, version) == set()


def test_unpublishing_mid_run_leaves_nothing_public(book):
    version = page_images.start(fresh(book))
    page_images.run_batch(book.pk, version, limit=1)
    PdfBook.objects.filter(pk=book.pk).update(status="draft")

    page_images.run_batch(book.pk, version)

    assert fresh(book).pages_version == ""
    assert page_images.public_info(fresh(book)) is None
