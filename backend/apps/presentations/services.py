"""Prezentatsiya mantiqi: ko'rinish, yaratish, nashr, import/eksport, o'quvchi jarayoni."""

import json
import uuid
from datetime import datetime
from pathlib import Path
from typing import Any

from django.db import IntegrityError, transaction
from django.db.models import Count, Q, QuerySet
from django.utils import timezone
from django.utils.text import slugify
from rest_framework.exceptions import APIException, NotFound, ValidationError

from apps.content.cache import is_staff
from apps.content.models import PdfBookChapter
from apps.content.pdf_services import public_pdf_books, visible_pdf_books

from .models import ConversionStatus, Presentation, PresentationProgress, Source, Status
from .rules import validate_slides
from .themes import THEMES, subject_theme

EXPORT_FORMAT = "darslik365.presentation"
EXPORT_VERSION = 1
SEEDS_DIR = Path(__file__).resolve().parent / "seeds"
SAMPLE_SUBJECTS = ("math", "bio", "tarix", "geo")
MAX_QUIZ_SCORES = 30


class PresentationExists(APIException):
    status_code = 409
    default_code = "presentation_exists"
    default_detail = "This topic already has a presentation."


class ConversionNotReady(APIException):
    status_code = 409
    default_code = "conversion_not_ready"
    default_detail = "PDF pages are not ready yet."


# --- Ko'rinish ---


def visible_presentation(request, chapter_id) -> Presentation:
    """O'quvchi/mehmon: nashr qilingan kitob + nashr qilingan prezentatsiya. Staff: hammasi.

    Kitob ko'rinish qoidasi `visible_pdf_books` bilan bir xil (yagona manba)."""
    books = visible_pdf_books(request)
    queryset = Presentation.objects.select_related("chapter__book__subject").filter(
        chapter_id=chapter_id, chapter__book__in=books
    )
    if not is_staff(request.user):
        queryset = queryset.filter(status=Status.PUBLISHED)
    presentation = queryset.first()
    if presentation is None:
        raise NotFound()
    return presentation


# --- Ochiq katalog (`/taqdimotlar`) ---


def public_presentations() -> QuerySet[Presentation]:
    """Katalog: nashr qilingan kitobdagi nashr qilingan prezentatsiyalar — staff uchun ham
    (ochiq ro'yxat qoidasi `public_pdf_books` bilan bir xil)."""
    return Presentation.objects.filter(
        status=Status.PUBLISHED, chapter__book__in=public_pdf_books()
    ).select_related("chapter__book__subject")


def _search(queryset: QuerySet[Presentation], query: str) -> QuerySet[Presentation]:
    from apps.games.services import (
        cyr_to_lat,  # o'zbek kirill → lotin (o'yinlar qidiruvi bilan bir xil)
    )

    query = query.strip()
    if not query:
        return queryset
    condition = Q()
    for term in {query, cyr_to_lat(query)}:
        condition |= (
            Q(title__icontains=term)
            | Q(chapter__title__icontains=term)
            | Q(chapter__book__title__uz__icontains=term)
            | Q(chapter__book__title__ru__icontains=term)
            | Q(chapter__book__title__en__icontains=term)
            | Q(chapter__book__subject__title__uz__icontains=term)
            | Q(chapter__book__subject__title__ru__icontains=term)
            | Q(chapter__book__subject__title__en__icontains=term)
        )
    return queryset.filter(condition)


def search_presentations(
    query: str = "", grade: int | None = None, subject: str = ""
) -> QuerySet[Presentation]:
    """Sinf → fan → kitob → mundarija tartibi (darslikdagi o'rni bilan)."""
    queryset = _search(public_presentations(), query)
    if grade is not None:
        queryset = queryset.filter(chapter__book__grade=grade)
    if subject:
        queryset = queryset.filter(chapter__book__subject__slug=subject)
    return queryset.order_by(
        "chapter__book__grade",
        "chapter__book__subject__order",
        "chapter__book__subject__slug",
        "chapter__book__slug",
        "chapter__page",
        "chapter__order",
    )


def presentation_facets(query: str = "", grade: int | None = None, subject: str = "") -> dict:
    """Filtrlar uchun sonlar: sinflar fan filtri bilan, fanlar sinf filtri bilan (o'zi hisobga
    olinmaydi — tanlovni almashtirish doim ko'rinadi). Faqat taqdimoti borlari."""
    base = _search(public_presentations(), query)
    by_grade = base.filter(chapter__book__subject__slug=subject) if subject else base
    by_subject = base.filter(chapter__book__grade=grade) if grade is not None else base
    grades = (
        by_grade.values("chapter__book__grade")
        .annotate(count=Count("pk"))
        .order_by("chapter__book__grade")
    )
    subjects = (
        by_subject.values(
            "chapter__book__subject__slug",
            "chapter__book__subject__title",
            "chapter__book__subject__order",
        )
        .annotate(count=Count("pk"))
        .order_by("chapter__book__subject__order", "chapter__book__subject__slug")
    )
    return {
        "total": base.count(),
        "grades": [{"grade": row["chapter__book__grade"], "count": row["count"]} for row in grades],
        "subjects": [
            {
                "slug": row["chapter__book__subject__slug"],
                "title": row["chapter__book__subject__title"],
                "count": row["count"],
            }
            for row in subjects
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
    chapter = (
        PdfBookChapter.objects.select_related("book__subject").filter(pk=data["chapter_id"]).first()
    )
    if chapter is None:
        raise ValidationError({"chapter_id": ["not_found"]})
    book = chapter.book
    slides = clean_slides(data.get("slides") or [])
    try:
        with transaction.atomic():
            return Presentation.objects.create(
                chapter=chapter,
                title=data["title"],
                slug=_slug(data["title"]),
                subject=data.get("subject") or subject_theme(book.subject.slug),
                theme_override=data.get("theme_override") or "",
                grade=book.grade,
                source=data.get("source") or Source.TEMPLATE,
                slides=slides,
                created_by=user,
            )
    except IntegrityError as exc:
        raise PresentationExists() from exc


def publish(presentation: Presentation) -> None:
    if presentation.source == Source.PDF:
        if presentation.conversion_status != ConversionStatus.READY or not presentation.page_count:
            raise ConversionNotReady()
    else:
        _slides, errors = validate_slides(presentation.slides, publish=True)
        if errors:
            raise ValidationError(errors)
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
