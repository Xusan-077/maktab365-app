"""Prezentatsiya mantiqi: ko'rinish, yaratish, nashr, import/eksport, o'quvchi jarayoni."""

import json
import os
import re
import tempfile
import uuid
from datetime import datetime
from pathlib import Path
from typing import Any

import structlog
from django.conf import settings
from django.core.files.base import ContentFile, File
from django.db import IntegrityError, transaction
from django.db.models import Count, F, OuterRef, Q, QuerySet, Subquery
from django.utils import timezone
from django.utils.text import slugify
from rest_framework.exceptions import APIException, NotFound, ValidationError

from apps.books import pdfmeta
from apps.content.admin_services import UploadError, sniff_mime
from apps.content.cache import is_staff
from apps.content.models import PdfBookChapter, Subject
from apps.content.pdf_services import public_pdf_books, visible_pdf_books
from apps.content.storage import covers_storage

from . import storage as pdf_storage
from .models import Presentation, PresentationProgress, Source, Status
from .rules import validate_slides
from .themes import THEMES, subject_theme

EXPORT_FORMAT = "darslik365.presentation"
EXPORT_VERSION = 1
SEEDS_DIR = Path(__file__).resolve().parent / "seeds"
SAMPLE_SUBJECTS = ("math", "bio", "tarix", "geo")
MAX_QUIZ_SCORES = 30
logger = structlog.get_logger()


class PresentationExists(APIException):
    status_code = 409
    default_code = "presentation_exists"
    default_detail = "This topic already has a presentation."


class HtmlMissing(APIException):
    status_code = 409
    default_code = "html_missing"
    default_detail = "Upload the HTML file first."


class NotHtmlSource(APIException):
    status_code = 409
    default_code = "not_html_source"
    default_detail = "This presentation does not use an HTML file."


class PdfMissing(APIException):
    status_code = 409
    default_code = "pdf_missing"
    default_detail = "Upload the PDF file first."


class NotPdfSource(APIException):
    status_code = 409
    default_code = "not_pdf_source"
    default_detail = "This presentation does not use a PDF file."


# --- Ko'rinish ---


def _ready() -> Q:
    """Ko'rsatishga tayyor: PDF fayli yuklangan, PPTX shablonli JSON'ning PDF'i tayyorlangan
    (qayta tayyorlanayotganda eski PDF ko'rinadi). Shablonsiz JSON ko'rsatilmaydi."""
    return ~Q(source=Source.PDF, page_count=0) & ~(
        Q(source=Source.JSON) & (Q(page_count=0) | Q(pptx_template__isnull=True))
    )


def visible_presentation(request, chapter_id) -> Presentation:
    """Mavzu pleeri. O'quvchi/mehmon: nashr qilingan kitob + nashr qilingan, tayyor taqdimot.
    Staff: hammasi. Kitob ko'rinish qoidasi `visible_pdf_books` bilan bir xil (yagona manba)."""
    books = visible_pdf_books(request)
    queryset = Presentation.objects.select_related("chapter__book__subject").filter(
        chapter_id=chapter_id, chapter__book__in=books
    )
    if not is_staff(request.user):
        queryset = queryset.filter(_ready(), status=Status.PUBLISHED)
    presentation = queryset.first()
    if presentation is None:
        raise NotFound()
    return presentation


# --- Ochiq katalog (`/taqdimotlar`) ---


def public_presentations() -> QuerySet[Presentation]:
    """Saytda ochiq barcha taqdimotlar (har qanday manba): nashr qilingan, tayyor; darslikka
    bog'langani — faqat nashr qilingan kitobda, erkin mavzu — o'zi. Staff uchun ham shu
    (ochiq ro'yxat qoidasi `public_pdf_books` bilan bir xil)."""
    return (
        Presentation.objects.filter(_ready(), status=Status.PUBLISHED)
        .filter(Q(chapter__isnull=True) | Q(chapter__book__in=public_pdf_books()))
        .select_related("chapter__book__subject")
    )


def subject_titles(slugs) -> dict[str, dict]:
    return dict(Subject.objects.filter(slug__in=set(slugs)).values_list("slug", "title"))


def _search(queryset: QuerySet[Presentation], query: str) -> QuerySet[Presentation]:
    from apps.games.services import (
        cyr_to_lat,  # o'zbek kirill → lotin (o'yinlar qidiruvi bilan bir xil)
    )

    query = query.strip()
    if not query:
        return queryset
    condition = Q()
    for term in {query, cyr_to_lat(query)}:
        subjects = Subject.objects.filter(
            Q(title__uz__icontains=term)
            | Q(title__ru__icontains=term)
            | Q(title__en__icontains=term)
            | Q(slug__icontains=term)
        ).values("slug")
        condition |= (
            Q(title__icontains=term)
            | Q(topic__icontains=term)
            | Q(chapter__title__icontains=term)
            | Q(chapter__book__title__uz__icontains=term)
            | Q(chapter__book__title__ru__icontains=term)
            | Q(chapter__book__title__en__icontains=term)
            | Q(subject_slug__in=subjects)
        )
    return queryset.filter(condition)


def _filtered(query: str, grade: int | None, subject: str) -> QuerySet[Presentation]:
    queryset = _search(public_presentations(), query)
    if grade is not None:
        queryset = queryset.filter(grade=grade)
    if subject:
        queryset = queryset.filter(subject_slug=subject)
    return queryset


def search_presentations(
    query: str = "", grade: int | None = None, subject: str = ""
) -> QuerySet[Presentation]:
    """Sinf → fan → darslik → mundarija tartibi; erkin mavzular fan ichida oxirida."""
    subject_order = Subject.objects.filter(slug=OuterRef("subject_slug")).values("order")[:1]
    return (
        _filtered(query, grade, subject)
        .annotate(subject_order=Subquery(subject_order))
        .order_by(
            "grade",
            F("subject_order").asc(nulls_last=True),
            "subject_slug",
            F("chapter__book__slug").asc(nulls_last=True),
            F("chapter__page").asc(nulls_last=True),
            F("chapter__order").asc(nulls_last=True),
            "topic",
            "id",
        )
    )


def presentation_facets(query: str = "", grade: int | None = None, subject: str = "") -> dict:
    """Filtrlar uchun sonlar: sinflar fan filtri bilan, fanlar sinf filtri bilan (o'zi hisobga
    olinmaydi — tanlovni almashtirish doim ko'rinadi). Faqat taqdimoti borlari."""
    base = _filtered(query, None, "")
    by_grade = base.filter(subject_slug=subject) if subject else base
    by_subject = base.filter(grade=grade) if grade is not None else base
    grades = by_grade.values("grade").annotate(count=Count("pk")).order_by("grade")
    counts = dict(
        by_subject.exclude(subject_slug="")
        .values("subject_slug")
        .annotate(count=Count("pk"))
        .order_by("subject_slug")
        .values_list("subject_slug", "count")
    )
    known = {row.slug: row for row in Subject.objects.filter(slug__in=counts)}
    order = sorted(counts, key=lambda slug: (known[slug].order if slug in known else 10_000, slug))
    return {
        "total": base.count(),
        "grades": [{"grade": row["grade"], "count": row["count"]} for row in grades],
        "subjects": [
            {
                "slug": slug,
                "title": known[slug].title if slug in known else {"uz": slug},
                "count": counts[slug],
            }
            for slug in order
        ],
    }


# --- Yaratish va yangilash ---


def _slug(title: str) -> str:
    base = slugify(title)[:60].strip("-") or "prezentatsiya"
    return f"{base}-{uuid.uuid4().hex[:8]}"


def clean_slides(raw: Any) -> list[dict]:
    """Qoralama saqlash: har slayd sxemasi va so'z chegarasi; to'plam qoidalari — nashrda."""
    slides, errors = validate_slides(raw, publish=False)
    if errors:
        raise ValidationError(errors)
    return slides


def create_presentation(user, data: dict) -> Presentation:
    """`template`/`html` manba: darslik mavzusiga bog'langan qoralama. Mavzu nomi, fan va sinf
    kitobdan; `title` berilmasa — mavzu nomi."""
    chapter = (
        PdfBookChapter.objects.select_related("book__subject").filter(pk=data["chapter_id"]).first()
    )
    if chapter is None:
        raise ValidationError({"chapter_id": ["not_found"]})
    book = chapter.book
    title = data.get("title") or chapter.title[:200]
    slides = clean_slides(data.get("slides") or [])
    try:
        with transaction.atomic():
            return Presentation.objects.create(
                chapter=chapter,
                title=title,
                topic=chapter.title[:200],
                subject_slug=book.subject.slug,
                slug=_slug(title),
                subject=data.get("base_theme") or subject_theme(book.subject.slug),
                theme_override=data.get("theme_override") or "",
                grade=book.grade,
                source=data.get("source") or Source.TEMPLATE,
                slides=slides,
                created_by=user,
            )
    except IntegrityError as exc:
        raise PresentationExists() from exc


# --- HTML manba ---

# `<section class="slide ...">` — taqdimot slaydlari (docs/prototype/gen_*.py shablonlari).
SLIDE_RE = re.compile(r"<section\b[^>]*\bclass=[\"'][^\"']*\bslide\b", re.IGNORECASE)
COVER_TYPES = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp"}
MAX_HTML_SLIDES = 100


def _read_html(file) -> tuple[bytes, int]:
    """HTML faylni tekshiradi: hajm, UTF-8, `<!doctype html>` boshi, slaydlar soni."""
    if file.size == 0:
        raise UploadError("file_empty")
    if file.size > settings.PRESENTATION_HTML_MAX_BYTES:
        raise UploadError("file_too_large", 413)
    data = file.read()
    try:
        text = data.decode("utf-8-sig")
    except UnicodeDecodeError as exc:
        raise UploadError("unsupported_type", 415) from exc
    if not text.lstrip()[:15].lower().startswith("<!doctype html"):
        raise UploadError("unsupported_type", 415)
    slides = len(SLIDE_RE.findall(text))
    if not 1 <= slides <= MAX_HTML_SLIDES:
        raise ValidationError({"file": ["no_slides" if slides == 0 else "too_many"]})
    return data, slides


def _read_cover(file) -> tuple[bytes, str]:
    if file.size == 0:
        raise UploadError("file_empty")
    if file.size > settings.ADMIN_UPLOAD_MAX_IMAGE_BYTES:
        raise UploadError("file_too_large", 413)
    data = file.read()
    mime = sniff_mime(data[:16])
    if mime not in COVER_TYPES:
        raise UploadError("unsupported_type", 415)
    return data, COVER_TYPES[mime]


def _drop_files(*keys: str) -> None:
    """Eski fayllar tranzaksiyadan keyin o'chiriladi (xato bo'lsa ham asosiy amal saqlanadi)."""
    storage = covers_storage()

    def run() -> None:
        for key in keys:
            if key:
                try:
                    storage.delete(key)
                except Exception:  # saqlash xatosi amalni buzmasin — faqat log
                    structlog.get_logger().warning("presentation_file_delete_failed", key=key)

    transaction.on_commit(run)


def upload_html(presentation: Presentation, html_file, cover=None) -> Presentation:
    """HTML taqdimot (va ixtiyoriy muqova) yuklash: eski fayllar almashtiriladi."""
    if presentation.source != Source.HTML:
        raise NotHtmlSource()
    data, slides = _read_html(html_file)
    cover_data = _read_cover(cover) if cover is not None else None
    storage = covers_storage()
    folder = f"presentations/{presentation.pk}"
    old = [presentation.html_file]
    presentation.html_file = storage.save(f"{folder}/{uuid.uuid4().hex}.html", ContentFile(data))
    presentation.html_size = len(data)
    presentation.page_count = slides
    if cover_data is not None:
        old.append(presentation.cover_image)
        presentation.cover_image = storage.save(
            f"{folder}/{uuid.uuid4().hex}.{cover_data[1]}", ContentFile(cover_data[0])
        )
    presentation.save(
        update_fields=["html_file", "html_size", "page_count", "cover_image", "updated_at"]
    )
    _drop_files(*old)
    return presentation


# --- PDF manba (darsliklar andozasi: `apps/content/pdf_services.py`) ---

PDF_MAGIC = b"%PDF-"


def _pdf_pages(handle) -> int:
    """Sahifalar soni (faqat o'qiladi, fayl o'zgarmaydi). Shifrlangan/buzuq PDF rad etiladi."""
    from pypdf import PdfReader
    from pypdf.errors import PyPdfError

    try:
        reader = PdfReader(handle, strict=False)
        if reader.is_encrypted:
            raise ValidationError({"file": ["pdf_encrypted"]})
        pages = len(reader.pages)
    except (PyPdfError, ValueError, KeyError, RecursionError, OSError) as exc:
        raise ValidationError({"file": ["invalid_pdf"]}) from exc
    if pages < 1:
        raise ValidationError({"file": ["invalid_pdf"]})
    return pages


def _validate_declared_pdf(filename: str, size: int, content_type: str) -> None:
    """Mijoz aytgan nom, tur va hajm (≤ `ADMIN_UPLOAD_MAX_PDF_BYTES`): yuklashdan oldin."""
    if not (filename or "").lower().endswith(".pdf"):
        raise UploadError("unsupported_type", 415)
    if (content_type or "").split(";")[0].strip().lower() != "application/pdf":
        raise UploadError("unsupported_type", 415)
    if size <= 0:
        raise UploadError("file_empty")
    if size > settings.ADMIN_UPLOAD_MAX_PDF_BYTES:
        raise UploadError("file_too_large", 413)


def _require_pdf_source(presentation: Presentation) -> None:
    if presentation.source != Source.PDF:
        raise NotPdfSource()


def begin_pdf_upload(
    presentation: Presentation, filename: str, size: int, content_type: str
) -> pdf_storage.UploadPlan:
    _require_pdf_source(presentation)
    _validate_declared_pdf(filename, size, content_type)
    plan = pdf_storage.start_upload(presentation.pk, size)
    with transaction.atomic():
        row = Presentation.objects.select_for_update().get(pk=presentation.pk)
        old_key, old_upload = row.pdf_pending_file, row.pdf_pending_upload_id
        row.pdf_pending_file, row.pdf_pending_upload_id = plan.key, plan.upload_id
        row.save(update_fields=["pdf_pending_file", "pdf_pending_upload_id", "updated_at"])
    if old_key:  # oldingi tugallanmagan urinish
        pdf_storage.abort_upload(old_key, old_upload)
        pdf_storage.delete(old_key)
    return plan


def _drop_pending(presentation: Presentation, key: str, upload_id: str = "") -> None:
    pdf_storage.abort_upload(key, upload_id)
    pdf_storage.delete(key)
    Presentation.objects.filter(pk=presentation.pk).update(
        pdf_pending_file="", pdf_pending_upload_id=""
    )


def _inspect_stored_pdf(key: str) -> tuple[int, int]:
    """Saqlashdagi faylni o'qib tekshiradi: hajm, `%PDF-` imzosi, sahifalar soni (pypdf)."""
    storage = covers_storage()
    if not key or not storage.exists(key):
        raise UploadError("upload_incomplete")
    size = storage.size(key)
    if size <= 0:
        raise UploadError("file_empty")
    if size > settings.ADMIN_UPLOAD_MAX_PDF_BYTES:
        raise UploadError("file_too_large", 413)
    with storage.open(key, "rb") as handle:
        if not handle.read(len(PDF_MAGIC)).startswith(PDF_MAGIC):
            raise UploadError("unsupported_type", 415)
        handle.seek(0)
        pages = _pdf_pages(handle)
    return size, pages


def optimize_stored_pdf(presentation_id, key: str) -> tuple[str, int] | None:
    """PDF'ni pdf.js Range bilan tez ochiladigan shaklda qayta yozadi (`books.pdfmeta.optimize`:
    qpdf, object streams; mazmun o'zgarmaydi) va yangi kalit bilan saqlaydi: `(kalit, hajm)`.

    Asl fayllarda sahifa obyektlari fayl bo'ylab sochilgan bo'ladi va pdf.js hujjatni ochishning
    o'zida deyarli butun faylni o'qiydi (240 bet / 24 MB: 92 so'rov, 24 MB); qayta yozilgani
    1 so'rov va ~0.2 MB bilan ochiladi. Bo'lmasa (`None`) asl fayl o'z holicha qoladi — taqdimot
    baribir ochiladi, faqat sekinroq. Asl faylni chaqiruvchi o'chiradi.
    """
    storage = covers_storage()
    with tempfile.TemporaryDirectory() as folder:
        path = os.path.join(folder, "optimized.pdf")
        with storage.open(key, "rb") as handle:
            if not pdfmeta.optimize(handle, path):
                logger.warning("presentation_pdf_optimize_failed", key=key)
                return None
        try:
            with open(path, "rb") as optimized:
                new_key = storage.save(pdf_storage.pdf_key(presentation_id), File(optimized))
        except Exception:  # noqa: BLE001 — saqlash xatosi yuklashni to'xtatmaydi: asl fayl qoladi
            logger.warning("presentation_pdf_optimize_store_failed", key=key)
            return None
    return new_key, storage.size(new_key)


def _activate_pdf(presentation: Presentation, key: str, upload_id: str = "") -> Presentation:
    """Saqlangan faylni tekshirib taqdimotga biriktiradi; eski fayl tranzaksiyadan keyin o'chadi."""
    try:
        size, pages = _inspect_stored_pdf(key)
    except (UploadError, ValidationError):
        _drop_pending(presentation, key, upload_id)
        raise
    optimized = optimize_stored_pdf(presentation.pk, key)
    if optimized:
        pdf_storage.delete(key)
        key, size = optimized
    with transaction.atomic():
        row = Presentation.objects.select_for_update().get(pk=presentation.pk)
        old_key = row.pdf_file.name if row.pdf_file else ""
        row.pdf_file.name = key
        row.pdf_size, row.page_count = size, pages
        row.pdf_pending_file = row.pdf_pending_upload_id = ""
        # Eski faylning avtomatik muqovasi (va eski server rasmlari) endi mos emas: admin sahifasi
        # yangi PDF'ning 1-sahifasidan muqovani brauzerda chizib qayta yuklaydi (`set_page_cover`).
        stale = [row.page_cover, *_legacy_page_keys(row.page_images)]
        row.page_cover = ""
        row.page_images = []
        row.save(
            update_fields=[
                "pdf_file",
                "pdf_size",
                "page_count",
                "pdf_pending_file",
                "pdf_pending_upload_id",
                "page_cover",
                "page_images",
                "updated_at",
            ]
        )
        _drop_files(*stale)
        if old_key and old_key != key:
            _drop_files(old_key)
    for field in (
        "pdf_file",
        "pdf_size",
        "page_count",
        "pdf_pending_file",
        "page_cover",
        "page_images",
        "updated_at",
    ):
        setattr(presentation, field, getattr(row, field))
    presentation.pdf_pending_upload_id = ""
    return presentation


def _legacy_page_keys(page_images: list) -> list[str]:
    """Eski server rasmlari (`page_images`, endi yaratilmaydi): fayl kalitlari — tozalash uchun."""
    return [item["key"] for item in page_images or [] if isinstance(item, dict) and item.get("key")]


def set_cover(presentation: Presentation, cover) -> Presentation:
    """Admin yuklagan muqova (har qanday manba): PDF'ning avtomatik muqovasidan ustun."""
    data, ext = _read_cover(cover)
    old = presentation.cover_image
    presentation.cover_image = covers_storage().save(
        f"presentations/{presentation.pk}/{uuid.uuid4().hex}.{ext}", ContentFile(data)
    )
    presentation.save(update_fields=["cover_image", "updated_at"])
    _drop_files(old)
    return presentation


def remove_cover(presentation: Presentation) -> Presentation:
    """Admin muqovasini olib tashlaydi: PDF'da 1-sahifa (avtomatik) muqovasi qaytadi."""
    old = presentation.cover_image
    if old:
        presentation.cover_image = ""
        presentation.save(update_fields=["cover_image", "updated_at"])
        _drop_files(old)
    return presentation


def set_page_cover(presentation: Presentation, cover) -> Presentation:
    """PDF'ning 1-sahifasidan avtomatik muqova: admin sahifasi uni brauzerda (pdf.js) chizib
    yuboradi — server PDF'ni rasmga aylantirmaydi. Admin yuklagan `cover_image` baribir ustun."""
    _require_pdf_source(presentation)
    if not presentation.pdf_file:
        raise PdfMissing()
    data, ext = _read_cover(cover)
    old = presentation.page_cover
    presentation.page_cover = covers_storage().save(
        f"presentations/{presentation.pk}/{uuid.uuid4().hex}.{ext}", ContentFile(data)
    )
    presentation.save(update_fields=["page_cover", "updated_at"])
    _drop_files(old)
    return presentation


def complete_pdf_upload(presentation: Presentation, parts: list[dict]) -> Presentation:
    """R2/S3 multipart'ni yakunlaydi, so'ng faylni tekshirib biriktiradi."""
    _require_pdf_source(presentation)
    key, upload_id = presentation.pdf_pending_file, presentation.pdf_pending_upload_id
    if not key or not upload_id:
        raise UploadError("no_pending_upload", 409)
    try:
        pdf_storage.finish_multipart(key, upload_id, parts)
    except UploadError:
        _drop_pending(presentation, key, upload_id)
        raise
    return _activate_pdf(presentation, key)


def abort_pdf_upload(presentation: Presentation) -> None:
    """Tugallanmagan yuklashni bekor qiladi (joriy faylga tegmaydi)."""
    key, upload_id = presentation.pdf_pending_file, presentation.pdf_pending_upload_id
    if key:
        _drop_pending(presentation, key, upload_id)


def upload_pdf(presentation: Presentation, pdf) -> Presentation:
    """Lokal (dev) rejim: fayl backend orqali keladi; R2/S3 da — faqat to'g'ridan-to'g'ri."""
    if pdf_storage.is_remote():
        raise UploadError("direct_upload_required", 409)
    _require_pdf_source(presentation)
    _validate_declared_pdf(
        pdf.name or "", pdf.size, getattr(pdf, "content_type", "") or "application/pdf"
    )
    head = pdf.read(len(PDF_MAGIC))
    pdf.seek(0)
    if not head.startswith(PDF_MAGIC):
        raise UploadError("unsupported_type", 415)
    key = covers_storage().save(pdf_storage.pdf_key(presentation.pk), pdf)
    return _activate_pdf(presentation, key)


def delete_presentation(presentation: Presentation) -> None:
    pdf_storage.abort_upload(presentation.pdf_pending_file, presentation.pdf_pending_upload_id)
    keys = (
        presentation.html_file,
        presentation.cover_image,
        presentation.pdf_file.name if presentation.pdf_file else "",
        presentation.pdf_pending_file,
        presentation.page_cover,
        presentation.pptx_file,
        *_legacy_page_keys(presentation.page_images),
    )
    presentation.delete()
    _drop_files(*keys)


def publish(presentation: Presentation) -> None:
    if presentation.source == Source.HTML:
        if not presentation.html_file or not presentation.page_count:
            raise HtmlMissing()
    elif presentation.source == Source.PDF:
        # O'quvchi PDF'ni o'zi (pdf.js) ko'radi: fayl yuklangan bo'lsa yetarli.
        if not presentation.pdf_file or not presentation.page_count:
            raise PdfMissing()
    elif presentation.source == Source.TEMPLATE:
        _slides, errors = validate_slides(presentation.slides, publish=True)
        if errors:
            raise ValidationError(errors)
    # `json` (PPTX shablon): slaydlar saqlashda tekshirilgan; PDF tayyor bo'lgach ko'rinadi.
    presentation.status = Status.PUBLISHED
    presentation.published_at = presentation.published_at or timezone.now()
    presentation.save(update_fields=["status", "published_at", "updated_at"])


def unpublish(presentation: Presentation) -> None:
    presentation.status = Status.DRAFT
    presentation.save(update_fields=["status", "updated_at"])


# --- Import / eksport ---


def export_deck(presentation: Presentation) -> dict:
    return {
        "format": EXPORT_FORMAT,
        "version": EXPORT_VERSION,
        "title": presentation.title,
        "subject": presentation.subject,
        "slides": presentation.slides,
    }


def preview_import(deck: Any) -> dict:
    """JSON'ni tekshiradi va normallashtirilgan ko'rinishini qaytaradi. **Hech narsa saqlamaydi.**

    Qabul qiladi: eksport formati (`{format, version, title, subject, slides}`) yoki
    slaydlar ro'yxati. Nashr qoidalari bilan tekshiriladi: import qilingan to'plam darrov
    nashrga tayyor bo'lishi uchun.
    """
    errors: dict[str, list[str]] = {}
    title = ""
    subject = None
    raw_slides: Any = deck
    if isinstance(deck, dict):
        if deck.get("format", EXPORT_FORMAT) != EXPORT_FORMAT:
            errors["format"] = ["unknown_format"]
        version = deck.get("version", EXPORT_VERSION)
        if not isinstance(version, int) or version > EXPORT_VERSION:
            errors["version"] = ["unsupported_version"]
        title = deck.get("title") if isinstance(deck.get("title"), str) else ""
        subject = deck.get("subject")
        if subject is not None and subject not in THEMES:
            errors["subject"] = ["invalid_choice"]
            subject = None
        raw_slides = deck.get("slides")
    slides, slide_errors = validate_slides(raw_slides, publish=True)
    errors.update(slide_errors)
    return {
        "valid": not errors,
        "title": title.strip()[:200],
        "subject": subject,
        "slides": slides,
        "slide_count": len(raw_slides) if isinstance(raw_slides, list) else 0,
        "errors": errors,
    }


def load_sample(subject: str) -> dict:
    if subject not in SAMPLE_SUBJECTS:
        raise NotFound()
    return json.loads((SEEDS_DIR / f"{subject}.json").read_text(encoding="utf-8"))


# --- O'quvchi jarayoni ---


def _clean_progress(presentation: Presentation, data: dict) -> dict:
    ids = (
        {slide["id"] for slide in presentation.slides}
        if presentation.source == Source.TEMPLATE
        else {str(n) for n in range(1, presentation.page_count + 1)}
    )
    quiz_ids = {s["id"] for s in presentation.slides if s.get("type") == "quiz"}
    completed = [
        slide_id for slide_id in dict.fromkeys(data["completed_slides"]) if slide_id in ids
    ]
    scores = {
        key: {"score": min(value["score"], value["total"]), "total": value["total"]}
        for key, value in list(data["quiz_scores"].items())[:MAX_QUIZ_SCORES]
        if key in quiz_ids
    }
    last = min(data["last_slide"], max(presentation.slide_count - 1, 0))
    return {"last_slide": last, "completed_slides": completed, "quiz_scores": scores}


def apply_progress(
    user, presentation: Presentation, data: dict, client_at: datetime | None
) -> PresentationProgress:
    """Idempotent: qat'iy yangiroq mijoz vaqti yutadi; noma'lum slayd id'lari tashlab yuboriladi."""
    now = timezone.now()
    at = min(client_at, now) if client_at else now
    values = _clean_progress(presentation, data)
    for _attempt in range(2):
        try:
            with transaction.atomic():
                row, created = PresentationProgress.objects.select_for_update().get_or_create(
                    user=user,
                    presentation=presentation,
                    defaults={**values, "client_updated_at": at},
                )
                if not created and at > row.client_updated_at:
                    for field, value in values.items():
                        setattr(row, field, value)
                    row.client_updated_at = at
                    row.save()
                return row
        except IntegrityError:  # ikki parallel birinchi yozuv
            continue
    raise RuntimeError("presentation progress upsert did not settle")  # pragma: no cover
