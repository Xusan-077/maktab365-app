"""Muqovasi yo'q (`auto`) kitobga PDF'ning 1-beti muqova qilib qo'yiladi (`first_page`).

Admin o'z rasmini yoki PDF 1-betini tanlagan kitobga tegilmaydi.
"""

import uuid

import structlog
from django.core.files.base import ContentFile
from django.db import transaction

from apps.content import pdfmeta

from . import cover_variants
from . import pdf_storage as storage
from .models import CoverMode, PdfBook
from .storage import covers_storage

logger = structlog.get_logger(__name__)


def apply(book_id) -> bool:
    """Muqova qo'yilsa `True`. Fayl o'qilmasa yoki orada muqova tanlangan bo'lsa — `False`."""
    book = PdfBook.objects.filter(pk=book_id, cover_mode=CoverMode.AUTO).exclude(file="").first()
    if book is None:
        return False
    key = book.file.name
    try:
        with storage.opened(key) as handle:
            image = pdfmeta.inspect_pdf(handle, want_cover=True).cover
    except Exception:  # noqa: BLE001 — buzuq/yo'q fayl: generativ muqova qoladi
        logger.warning("first_page_cover_failed", book_id=str(book_id), key=key)
        return False
    name = covers_storage().save(
        f"covers/{book.pk}-{uuid.uuid4().hex[:8]}.webp", ContentFile(image)
    )
    with transaction.atomic():
        book = PdfBook.objects.select_for_update().get(pk=book.pk)
        if book.cover_mode != CoverMode.AUTO or book.file.name != key:
            # Chizish paytida admin muqova tanladi yoki fayl almashdi: bu rasm kerak emas.
            transaction.on_commit(lambda: storage.delete(name, covers_storage()))
            return False
        book.cover, book.cover_mode = name, CoverMode.FIRST_PAGE
        book.save(update_fields=["cover", "cover_mode", "updated_at"])
    cover_variants.generate_variants(book)
    return True
