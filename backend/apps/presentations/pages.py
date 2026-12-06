"""PDF taqdimot sahifalari → WebP rasmlar (pypdfium2), Celery'da (`tasks.render_pdf_pages`).

O'quvchi PDF faylni olmaydi: pleer faqat shu rasmlarni ko'rsatadi, PDF esa admin panelida qoladi
(ko'rish va yuklab olish). 1-sahifadan katalog kartasi uchun avtomatik muqova ham chiziladi.

Kalitlar: `presentations/<id>/pages-<32 hex>/<n>.webp` — har chizishda yangi papka (uzoq kesh
xavfsiz); muqova `presentations/<id>/<32 hex>.webp`. Fayl almashsa eski to'plam tozalanadi.
"""

import io
import tempfile
import uuid

import pypdfium2 as pdfium
import structlog
from django.core.files.base import ContentFile
from django.db import transaction
from pypdfium2 import PdfiumError

from apps.content.storage import covers_storage

from .models import ConversionStatus, Presentation, Source

logger = structlog.get_logger(__name__)

# Slayd to'liq ekranda (1080p) o'qiladigan sifatda: uzun tomoni shuncha piksel.
PAGE_LONG_SIDE = 1920
PAGE_QUALITY = 82
COVER_WIDTH = 800
COVER_MAX_HEIGHT = 1200
COVER_QUALITY = 80


class RenderError(Exception):
    """`conversion_error` ga yoziladigan barqaror kod bilan."""

    def __init__(self, code: str):
        super().__init__(code)
        self.code = code


def _webp(image, quality: int) -> bytes:
    buffer = io.BytesIO()
    image.save(buffer, format="WEBP", quality=quality, method=4)
    return buffer.getvalue()


def _render(page, scale: float):
    return page.render(scale=scale).to_pil().convert("RGB")


def render_page(page) -> tuple[bytes, int, int]:
    width, height = page.get_size()
    scale = PAGE_LONG_SIDE / max(width, height, 1.0)
    image = _render(page, scale)
    return _webp(image, PAGE_QUALITY), image.width, image.height


def render_cover(page) -> bytes:
    width, height = page.get_size()
    scale = min(COVER_WIDTH / max(width, 1.0), COVER_MAX_HEIGHT / max(height, 1.0))
    return _webp(_render(page, scale), COVER_QUALITY)


def page_keys(page_images: list[dict]) -> list[str]:
    return [item["key"] for item in page_images if item.get("key")]


def _drop(keys: list[str]) -> None:
    storage = covers_storage()
    for key in keys:
        if key:
            try:
                storage.delete(key)
            except Exception:  # noqa: BLE001 — yetim fayl asosiy amalni buzmasin
                logger.warning("presentation_page_delete_failed", key=key)


def _set_progress(presentation_id, key: str, **fields) -> None:
    """Faqat fayl hali o'sha bo'lsa (admin yangisini yuklamagan) yoziladi."""
    Presentation.objects.filter(pk=presentation_id, pdf_file=key).update(**fields)


def _render_document(presentation_id, key: str, source) -> tuple[list[dict], str]:
    storage = covers_storage()
    folder = f"presentations/{presentation_id}"
    pages_folder = f"{folder}/pages-{uuid.uuid4().hex}"
    saved: list[dict] = []
    cover_key = ""
    try:
        document = pdfium.PdfDocument(source)
    except PdfiumError as exc:
        raise RenderError("invalid_pdf") from exc
    try:
        total = len(document)
        if total < 1:
            raise RenderError("invalid_pdf")
        for index in range(total):
            page = document[index]
            try:
                data, width, height = render_page(page)
                if index == 0:
                    cover = render_cover(page)
                    cover_key = storage.save(
                        f"{folder}/{uuid.uuid4().hex}.webp", ContentFile(cover)
                    )
            finally:
                page.close()
            name = storage.save(f"{pages_folder}/{index + 1:03d}.webp", ContentFile(data))
            saved.append({"key": name, "width": width, "height": height})
            _set_progress(
                presentation_id,
                key,
                conversion_progress=min(99, round((index + 1) * 100 / total)),
            )
    except RenderError:
        _drop([*page_keys(saved), cover_key])
        raise
    except (PdfiumError, OSError, ValueError, MemoryError) as exc:
        _drop([*page_keys(saved), cover_key])
        raise RenderError("render_failed") from exc
    finally:
        document.close()
    return saved, cover_key


def render_pdf_pages(presentation_id, key: str) -> None:
    """`key` dagi PDF'ning hamma sahifasini chizadi va taqdimotga biriktiradi.

    Chizish vaqtida admin boshqa fayl yuklagan bo'lsa natija tashlanadi (yangi fayl o'z vazifasini
    oladi). Xato — `conversion_status=failed` va barqaror kod (`invalid_pdf` / `render_failed`).
    """
    presentation = Presentation.objects.filter(pk=presentation_id, source=Source.PDF).first()
    if presentation is None or presentation.pdf_file.name != key:
        return
    _set_progress(
        presentation_id,
        key,
        conversion_status=ConversionStatus.PROCESSING,
        conversion_progress=0,
        conversion_error="",
    )
    try:
        # S3/R2 obyekti vaqtinchalik faylga oqim bilan (xotiraga to'liq yuklanmaydi).
        with tempfile.TemporaryFile() as temp:
            with covers_storage().open(key, "rb") as handle:
                for chunk in iter(lambda: handle.read(1024 * 1024), b""):
                    temp.write(chunk)
            temp.seek(0)
            pages, cover_key = _render_document(presentation_id, key, temp)
    except (RenderError, OSError) as exc:
        code = exc.code if isinstance(exc, RenderError) else "render_failed"
        logger.warning("presentation_render_failed", id=str(presentation_id), code=code)
        _set_progress(
            presentation_id,
            key,
            conversion_status=ConversionStatus.FAILED,
            conversion_progress=0,
            conversion_error=code,
        )
        return

    with transaction.atomic():
        row = Presentation.objects.select_for_update().filter(pk=presentation_id).first()
        if row is None or row.pdf_file.name != key:
            stale = [*page_keys(pages), cover_key]
            old: list[str] = []
        else:
            stale = []
            old = [*page_keys(row.page_images), row.page_cover]
            row.page_images = pages
            row.page_cover = cover_key
            row.page_count = len(pages)
            row.conversion_status = ConversionStatus.READY
            row.conversion_progress = 100
            row.conversion_error = ""
            row.save(
                update_fields=[
                    "page_images",
                    "page_cover",
                    "page_count",
                    "conversion_status",
                    "conversion_progress",
                    "conversion_error",
                    "updated_at",
                ]
            )
    _drop(stale)
    transaction.on_commit(lambda: _drop(old))
