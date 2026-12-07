"""PPTX shablonlar: yuklash/o'chirish va taqdimotni fonda tayyorlash (`.pptx` + PDF).

Oqim: taqdimot saqlanadi → `queue_render` (holat `queued`, yangi token) → Celery
`tasks.render_pptx_deck` → `render` (`processing` → `ready` | `failed`). Natija faqat token mos
bo'lsa yoziladi (orada yana saqlangan bo'lsa eski natija tashlanadi); eski fayllar tranzaksiyadan
keyin o'chadi.
"""

import io
import uuid

import pypdfium2 as pdfium
import structlog
from django.core.files.base import ContentFile
from django.db import transaction
from rest_framework.exceptions import APIException, ValidationError

from apps.content.models import Subject
from apps.content.storage import covers_storage

from . import pptx_convert
from .models import PptxTemplate, Presentation, RenderStatus
from .pptx_render import RenderError, render_deck
from .pptx_rules import inspect_template
from .services import _drop_files

logger = structlog.get_logger(__name__)

COVER_WIDTH = 640


class TemplateInUse(APIException):
    status_code = 409
    default_code = "template_in_use"
    default_detail = "Shablon taqdimotlarda ishlatilmoqda."


def _read(key: str) -> bytes:
    with covers_storage().open(key, "rb") as handle:
        return handle.read()


# --- Shablonlar ---


def create_template(user, *, name: str, subject: str, upload) -> PptxTemplate:
    if not Subject.objects.filter(slug=subject).exists():
        raise ValidationError({"subject": ["not_found"]})
    data = upload.read()
    report = inspect_template(data)
    if report.errors:
        raise ValidationError({"file": report.errors})
    template = PptxTemplate(
        id=uuid.uuid4(),
        name=name.strip(),
        subject_slug=subject,
        size=len(data),
        layouts=report.layouts,
        fonts=report.fonts,
        missing_fonts=report.missing_fonts,
        created_by=user,
    )
    template.file.save("template.pptx", ContentFile(data), save=False)
    template.save()
    return template


def delete_template(template: PptxTemplate) -> None:
    if template.decks.exists():
        raise TemplateInUse()
    key = template.file.name
    template.delete()
    _drop_files(key)


# --- Taqdimot ---


def queue_render(deck: Presentation) -> None:
    """Taqdimotni qayta tayyorlashga qo'yadi (saqlash tranzaksiyasi tugagach task ketadi)."""
    from .tasks import render_pptx_deck

    token = uuid.uuid4().hex
    deck.render_status, deck.render_error, deck.render_token = RenderStatus.QUEUED, "", token
    deck.save(update_fields=["render_status", "render_error", "render_token", "updated_at"])
    transaction.on_commit(lambda: render_pptx_deck.delay(str(deck.pk), token))


def _cover(pdf: bytes) -> bytes:
    document = pdfium.PdfDocument(pdf)
    try:
        page = document[0]
        image = page.render(scale=COVER_WIDTH / page.get_width()).to_pil().convert("RGB")
    finally:
        document.close()
    out = io.BytesIO()
    image.save(out, "WEBP", quality=82)
    return out.getvalue()


def _page_count(pdf: bytes) -> int:
    document = pdfium.PdfDocument(pdf)
    try:
        return len(document)
    finally:
        document.close()


def _store(deck_id, suffix: str, data: bytes) -> str:
    return covers_storage().save(
        f"presentations/{deck_id}/{uuid.uuid4().hex}.{suffix}", ContentFile(data)
    )


def _claim(deck_id, token: str) -> Presentation | None:
    with transaction.atomic():
        deck = (
            Presentation.objects.select_for_update(of=("self",))
            .filter(pk=deck_id, render_token=token)
            .select_related("pptx_template")
            .first()
        )
        if deck is None or deck.pptx_template is None:
            return None
        deck.render_status = RenderStatus.PROCESSING
        deck.save(update_fields=["render_status"])
        return deck


def render(deck_id, token: str) -> None:
    """Celery task tanasi: `.pptx` yasaydi, PDF'ga aylantiradi, muqova chizadi va biriktiradi."""
    deck = _claim(deck_id, token)
    if deck is None:
        return
    new_keys: list[str] = []
    pptx_key = pdf_key = cover_key = ""
    pdf_size = pages = 0
    error = ""
    try:
        pptx = render_deck(_read(deck.pptx_template.file.name), deck.slides, deck.topic)
        pptx_key = _store(deck.pk, "pptx", pptx)
        new_keys.append(pptx_key)
        pdf = pptx_convert.to_pdf(pptx)
        pages = _page_count(pdf)
        pdf_key = _store(deck.pk, "pdf", pdf)
        cover_key = _store(deck.pk, "webp", _cover(pdf))
        new_keys += [pdf_key, cover_key]
        pdf_size = len(pdf)
    except (RenderError, pptx_convert.ConvertError) as exc:
        error = exc.code
    except Exception:  # noqa: BLE001 — har qanday kutilmagan xato holatda ko'rinsin
        logger.exception("pptx_render_failed", deck=str(deck.pk))
        error = "render_failed"

    with transaction.atomic():
        row = Presentation.objects.select_for_update().filter(pk=deck.pk).first()
        if row is None or row.render_token != token:
            _drop_files(*new_keys)  # eskirgan natija
            return
        stale: list[str] = []
        if pptx_key:
            stale.append(row.pptx_file)
            row.pptx_file, row.pptx_size = pptx_key, len(pptx)
        if pdf_key:
            stale += [row.pdf_file.name if row.pdf_file else "", row.page_cover]
            row.pdf_file.name, row.pdf_size, row.page_count = pdf_key, pdf_size, pages
            row.page_cover = cover_key
        row.render_status = RenderStatus.FAILED if error else RenderStatus.READY
        row.render_error = error
        row.save()
        _drop_files(*stale)


def drop_rendered(deck: Presentation) -> list[str]:
    """PPTX shablondan kod shabloniga o'tganda: tayyor fayllar endi kerak emas."""
    keys = [deck.pptx_file, deck.pdf_file.name if deck.pdf_file else "", deck.page_cover]
    deck.pptx_file, deck.pptx_size = "", 0
    deck.pdf_file.name, deck.pdf_size, deck.page_count, deck.page_cover = "", 0, 0, ""
    deck.render_status, deck.render_error, deck.render_token = RenderStatus.NONE, "", ""
    return keys
