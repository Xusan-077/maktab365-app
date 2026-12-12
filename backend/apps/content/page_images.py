"""Darslik betlarining ommaviy rasmlari: `covers` saqlashdagi `pages/<kitob>/<versiya>/`.

Har bet uchun `<n>-480.webp`, `<n>-1200.webp`, `<n>.json` (JSON oxirida yoziladi — u bor bo'lsa bet
tayyor, qayta ishga tushganda o'tkazib yuboriladi). Versiya hamma betlar tayyor bo'lgach e'lon
qilinadi, shu paytgacha eskisi (bo'lsa) ko'rsatilaveradi. Faqat nashr qilingan va yuklab olish
ochiq kitob ommaviy saqlashga chiqadi.
"""

import json
import uuid
from datetime import timedelta

import pypdfium2
import structlog
from django.conf import settings
from django.core.files.base import ContentFile
from django.db import transaction
from django.db.models import Q
from django.utils import timezone

from . import page_render, pdf_storage
from .cache import bump_content_version
from .models import PagesStatus, PdfBook, PdfBookStatus
from .storage import covers_storage

BATCH = 40
# Shundan eski "navbatda/aylantirilmoqda" holati to'xtab qolgan hisoblanadi (worker o'chgan).
STALE_AFTER = timedelta(minutes=30)

logger = structlog.get_logger(__name__)


def eligible(book: PdfBook) -> bool:
    published = book.status == PdfBookStatus.PUBLISHED
    return bool(published and book.allow_download and book.file)


def busy(book: PdfBook) -> bool:
    if book.pages_status not in (PagesStatus.QUEUED, PagesStatus.PROCESSING):
        return False
    return bool(book.pages_updated_at) and book.pages_updated_at > timezone.now() - STALE_AFTER


def _public_storage_ready() -> bool:
    """R2'da PDF bucket'i yopiq: rasmlar uchun alohida ommaviy bucket shart."""
    return (
        not pdf_storage.is_remote() or settings.STORAGES["covers"] != settings.STORAGES["default"]
    )


def _prefix(book_id, version: str) -> str:
    return f"pages/{book_id}/{version}/"


def _set(book_id, **fields) -> None:
    """Holat yozuvi signalsiz (`update`): har betda ochiq API keshi tozalanmaydi."""
    PdfBook.objects.filter(pk=book_id).update(**fields, pages_updated_at=timezone.now())


def start(book: PdfBook, force: bool = False) -> str | None:
    """Kitobni aylantirishga belgilaydi va versiyani qaytaradi (`None` — kerak/mumkin emas).

    `force` — har doim yangi versiya; aks holda tugallanmagan versiya davom ettiriladi.
    """
    book.refresh_from_db()
    if not eligible(book):
        return None
    if not force and (book.pages_status == PagesStatus.DONE or busy(book)):
        return None
    version = book.pages_pending_version
    if force and version:
        remove_versions(book.pk, [version])
    if force or not version:
        version = uuid.uuid4().hex
    _set(
        book.pk,
        pages_pending_version=version,
        pages_status=PagesStatus.QUEUED,
        pages_done=0,
        pages_error="",
    )
    return version


def request(book: PdfBook, force: bool = False) -> bool:
    """`start` + Celery navbati (`pages`)."""
    from .tasks import render_pdf_pages

    version = start(book, force)
    if version is None:
        return False
    transaction.on_commit(lambda: render_pdf_pages.delay(str(book.pk), version))
    return True


def _names(prefix: str) -> set[str]:
    try:
        return set(covers_storage().listdir(prefix)[1])
    except FileNotFoundError:
        return set()


def _write(name: str, data: bytes) -> None:
    store = covers_storage()
    store.delete(name)  # lokal saqlash mavjud nomni ustiga yozmaydi, boshqa nom beradi
    content = ContentFile(data, name=name)
    # R2'da Content-Type: python:slim `mimetypes` `.webp` ni bilmaydi.
    content.content_type = "image/webp" if name.endswith(".webp") else "application/json"
    store.save(name, content)


def _withdrawn(book_id, version: str) -> bool:
    """Versiya endi kerak emas: kitob yopildi, yashirildi, o'chdi, fayli yoki versiyasi almashdi."""
    wanted = Q(pages_pending_version=version) | Q(pages_version=version)
    open_books = PdfBook.objects.filter(allow_download=True, status=PdfBookStatus.PUBLISHED)
    return not open_books.filter(wanted, pk=book_id).exists()


def _render_missing(book_id, version: str, document, limit: int) -> int | None:
    """`limit` tagacha tayyor bo'lmagan betni yozadi; qolgan betlar sonini qaytaradi.

    `None` — aylantirish paytida versiya bekor bo'ldi: yozilganlar o'chirildi.
    """
    prefix = _prefix(book_id, version)
    existing = _names(prefix)
    todo = [i for i in range(len(document)) if f"{i + 1}.json" not in existing]
    done = len(document) - len(todo)
    for index in todo[:limit]:
        images, items, _ = page_render.render_page(document, index)
        for width, data in images.items():
            _write(f"{prefix}{index + 1}-{width}.webp", data)
        payload = json.dumps({"items": items}, ensure_ascii=False, separators=(",", ":"))
        _write(f"{prefix}{index + 1}.json", payload.encode())
        # Har betdan keyin: o'chirish ishlab bo'lgach yozilgan fayl ommaviy saqlashda qolmasin.
        if _withdrawn(book_id, version):
            _remove_quietly(book_id, [version])
            return None
        done += 1
        _set(book_id, pages_done=done)
    return len(document) - done


def run_batch(book_id, version: str, limit: int = BATCH) -> bool:
    """Navbatdagi betlar; `True` — yana bet qoldi. Eskirgan versiya uchun hech narsa qilmaydi."""
    book = PdfBook.objects.filter(pk=book_id).first()
    if book is None or book.pages_pending_version != version or not eligible(book):
        return False
    if not _public_storage_ready():
        _set(book.pk, pages_status=PagesStatus.FAILED, pages_error="no_public_storage")
        return False
    source = book.file.name
    _set(book.pk, pages_status=PagesStatus.PROCESSING)
    try:
        with pdf_storage.opened(source) as handle:
            document = pypdfium2.PdfDocument(getattr(handle, "file", handle))
            try:
                left = _render_missing(book.pk, version, document, limit)
                if left is None:
                    return False
                if left:
                    return True
                aspects = [page_render.aspect_of(document, i) for i in range(len(document))]
            finally:
                document.close()
    except Exception:  # noqa: BLE001 — buzuq PDF/saqlash xatosi: holat admin panelda ko'rinadi
        logger.exception("pdf_pages_failed", book=str(book_id))
        if _withdrawn(book_id, version):
            _remove_quietly(book_id, [version])
            return False
        _set(book_id, pages_status=PagesStatus.FAILED, pages_error="render_failed")
        return False
    _publish(book_id, version, source, aspects)
    return False


def _publish(book_id, version: str, source: str, aspects: list[float]) -> None:
    with transaction.atomic():
        book = PdfBook.objects.select_for_update().filter(pk=book_id).first()
        stale = (
            book is None
            or book.pages_pending_version != version
            or book.file.name != source
            or not eligible(book)
        )
        if stale:
            # Aylantirish paytida kitob o'zgardi: yozilgan rasmlar e'lon qilinmaydi.
            if book is None or book.pages_version != version:
                transaction.on_commit(lambda: _remove_quietly(book_id, [version]))
            return
        old = book.pages_version
        book.pages_version, book.pages_pending_version = version, ""
        book.pages_status, book.pages_error = PagesStatus.DONE, ""
        book.pages_done, book.page_aspects = len(aspects), aspects
        book.pages_updated_at = timezone.now()
        book.save(
            update_fields=[
                "pages_version",
                "pages_pending_version",
                "pages_status",
                "pages_error",
                "pages_done",
                "page_aspects",
                "pages_updated_at",
            ]
        )
        if old and old != version:
            transaction.on_commit(lambda: _remove_quietly(book_id, [old]))


def remove_versions(book_id, versions: list[str]) -> None:
    """Versiya papkalarini saqlashdan o'chiradi (S3: ommaviy o'chirish). Xatoni ko'taradi."""
    store = covers_storage()
    for version in filter(None, versions):
        prefix = _prefix(book_id, version)
        if hasattr(store, "bucket"):
            store.bucket.objects.filter(Prefix=prefix).delete()
            continue
        for name in _names(prefix):
            store.delete(prefix + name)
        store.delete(prefix.rstrip("/"))


def _remove_quietly(book_id, versions: list[str]) -> None:
    """Darhol o'chiradi; saqlash xatosi tahrirni buzmaydi, o'chirish navbatda takrorlanadi."""
    from .tasks import remove_page_images

    try:
        remove_versions(book_id, versions)
    except Exception:  # noqa: BLE001
        logger.exception("pdf_pages_delete_failed", book=str(book_id))
        remove_page_images.apply_async((str(book_id), versions), countdown=60)


def discard(book: PdfBook) -> None:
    """Kitobning barcha rasmlarini bekor qiladi (fayl almashdi, kitob yopildi yoki yashirildi)."""
    versions = [book.pages_version, book.pages_pending_version]
    book.pages_version = book.pages_pending_version = book.pages_error = ""
    book.pages_status, book.pages_done, book.page_aspects = PagesStatus.NONE, 0, []
    _set(
        book.pk,
        pages_version="",
        pages_pending_version="",
        pages_status=PagesStatus.NONE,
        pages_done=0,
        pages_error="",
        page_aspects=[],
    )
    book_id = book.pk
    transaction.on_commit(lambda: _remove_quietly(book_id, versions))
    transaction.on_commit(bump_content_version)


def public_info(book: PdfBook) -> dict | None:
    """O'qish oynasi uchun: rasmlar papkasi va betlar nisbati; tayyor bo'lmasa `None`."""
    if not eligible(book) or not book.pages_version:
        return None
    first = covers_storage().url(f"{_prefix(book.pk, book.pages_version)}1.json")
    return {"base_url": first.rsplit("/", 1)[0] + "/", "aspects": book.page_aspects}
