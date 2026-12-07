"""PPTX shablonli (JSON) va PDF taqdimotlar: yaratish, yangilash, ochiq ko'rinish.

Mavjud PDF yuklash mantiqi (`services.begin_pdf_upload` …) va fayl o'chirish
(`services.delete_presentation`) shu modelga ham ishlaydi."""

import uuid

from django.db import IntegrityError, transaction
from django.db.models import Count, Q, QuerySet
from django.utils import timezone
from django.utils.text import slugify
from rest_framework.exceptions import ValidationError

from apps.content.models import PdfBookChapter, Subject

from . import pptx_services
from .deck_rules import validate_deck
from .models import PptxTemplate, Presentation, RenderStatus, Source, Status
from .services import PresentationExists
from .themes import subject_theme

MAX_TOPIC = 200


def _slug(topic: str) -> str:
    base = slugify(topic)[:60].strip("-") or "taqdimot"
    return f"{base}-{uuid.uuid4().hex[:8]}"


def public_decks() -> QuerySet[Presentation]:
    """Saytda ochiq: PDF'i tayyor PPTX shablonli JSON yoki fayli yuklangan PDF; faqat nashr
    qilingan. Shablonsiz JSON (eski kod shablonlari) ko'rsatilmaydi — admin PPTX shablon
    tanlaydi."""
    return Presentation.objects.filter(status=Status.PUBLISHED).filter(
        # PPTX shablonli: PDF tayyor bo'lgach (qayta tayyorlanayotganda eski PDF ko'rinadi).
        Q(source=Source.JSON, pptx_template__isnull=False, page_count__gt=0)
        | Q(source=Source.PDF, page_count__gt=0)
    )


def subject_titles(slugs) -> dict[str, dict]:
    return dict(Subject.objects.filter(slug__in=set(slugs)).values_list("slug", "title"))


def search_decks(*, query: str = "", grade: int | None = None, subject: str = "") -> QuerySet:
    queryset = public_decks()
    if grade is not None:
        queryset = queryset.filter(grade=grade)
    if subject:
        queryset = queryset.filter(subject_slug=subject)
    for term in query.split()[:5]:
        queryset = queryset.filter(Q(topic__icontains=term) | Q(subject_slug__icontains=term))
    return queryset.order_by("grade", "subject_slug", "topic", "id")


def deck_facets(*, query: str = "", grade: int | None = None, subject: str = "") -> dict:
    base = search_decks(query=query)
    by_grade = base.filter(subject_slug=subject) if subject else base
    by_subject = base.filter(grade=grade) if grade is not None else base
    grades = by_grade.values("grade").annotate(count=Count("id")).order_by("grade")
    subjects = (
        by_subject.exclude(subject_slug="")
        .values("subject_slug")
        .annotate(count=Count("id"))
        .order_by("subject_slug")
    )
    titles = subject_titles(row["subject_slug"] for row in subjects)
    order = dict(Subject.objects.values_list("slug", "order"))
    return {
        "grades": [{"grade": row["grade"], "count": row["count"]} for row in grades],
        "subjects": sorted(
            (
                {
                    "slug": row["subject_slug"],
                    "title": titles.get(row["subject_slug"], {"uz": row["subject_slug"]}),
                    "count": row["count"],
                }
                for row in subjects
            ),
            key=lambda item: (order.get(item["slug"], 10_000), item["slug"]),
        ),
    }


def validate_meta(data: dict) -> dict[str, list[str]]:
    errors: dict[str, list[str]] = {}
    if not Subject.objects.filter(slug=data["subject"]).exists():
        errors["subject"] = ["not_found"]
    return errors


def clean_deck(raw) -> list[dict]:
    slides, errors = validate_deck(raw)
    if errors:
        raise ValidationError(errors)
    return slides


def get_pptx_template(template_id) -> PptxTemplate:
    template = PptxTemplate.objects.filter(pk=template_id).first()
    if template is None:
        raise ValidationError({"pptx_template": ["unknown_template"]})
    return template


def get_chapter(chapter_id) -> PdfBookChapter:
    chapter = PdfBookChapter.objects.select_related("book__subject").filter(pk=chapter_id).first()
    if chapter is None:
        raise ValidationError({"chapter_id": ["not_found"]})
    return chapter


def _chapter_taken(chapter: PdfBookChapter, exclude=None) -> bool:
    queryset = Presentation.objects.filter(chapter=chapter)
    if exclude is not None:
        queryset = queryset.exclude(pk=exclude.pk)
    return queryset.exists()


def _chapter_meta(chapter: PdfBookChapter) -> dict:
    """Darslik mavzusidan: fan slug'i, sinf, mavzu nomi va tema kaliti."""
    book = chapter.book
    return {
        "chapter": chapter,
        "subject_slug": book.subject.slug,
        "grade": book.grade,
        "topic": chapter.title[:MAX_TOPIC],
        "subject": subject_theme(book.subject.slug),
    }


def _save_unique(deck: Presentation, create: bool) -> Presentation:
    """Bitta mavzuga bitta taqdimot: poyga holatida ham 409 (`presentations_one_per_chapter`)."""
    try:
        with transaction.atomic():
            if create:
                deck.save(force_insert=True)
            else:
                deck.save()
    except IntegrityError as exc:
        raise PresentationExists() from exc
    return deck


def create_deck(user, data: dict) -> Presentation:
    if data.get("chapter_id"):
        chapter = get_chapter(data["chapter_id"])
        if _chapter_taken(chapter):
            raise PresentationExists()
        meta = _chapter_meta(chapter)
        if data.get("topic"):
            meta["topic"] = data["topic"]
    else:
        errors = validate_meta(data)
        if errors:
            raise ValidationError(errors)
        meta = {"subject_slug": data["subject"], "grade": data["grade"], "topic": data["topic"]}
    fields = {
        **meta,
        "title": meta["topic"][:200],
        "slug": _slug(meta["topic"]),
        "source": data["source"],
        "status": Status.PUBLISHED,
        "published_at": timezone.now(),
        "created_by": user,
    }
    if data["source"] == Source.JSON:
        fields["pptx_template"] = get_pptx_template(data["pptx_template"])
        fields["slides"] = clean_deck(data.get("deck"))
    deck = _save_unique(Presentation(**fields), create=True)
    if deck.pptx_template_id:
        pptx_services.queue_render(deck)
    return deck


def update_deck(deck: Presentation, data: dict) -> Presentation:
    if data.get("chapter_id") and data["chapter_id"] != deck.chapter_id:
        chapter = get_chapter(data["chapter_id"])
        if _chapter_taken(chapter, exclude=deck):
            raise PresentationExists()
        meta = _chapter_meta(chapter)
        for key, value in meta.items():
            setattr(deck, key, value)
        deck.title = meta["topic"][:200]
    if "subject" in data:
        errors = validate_meta({"subject": data["subject"]})
        if errors:
            raise ValidationError(errors)
        deck.subject_slug = data["subject"]
    if "grade" in data:
        deck.grade = data["grade"]
    if "topic" in data:
        deck.topic, deck.title = data["topic"], data["topic"][:200]
    rerender = False
    for key in ("pptx_template", "deck"):
        if key in data and deck.source != Source.JSON:
            raise ValidationError({key: ["not_json_source"]})
    if data.get("pptx_template"):
        template = get_pptx_template(data["pptx_template"])
        rerender = rerender or template.pk != deck.pptx_template_id
        deck.pptx_template = template
    if "deck" in data:
        slides = clean_deck(data["deck"])
        rerender = rerender or slides != deck.slides
        deck.slides = slides
    _save_unique(deck, create=False)
    if deck.pptx_template_id and (rerender or deck.render_status == RenderStatus.NONE):
        pptx_services.queue_render(deck)
    return deck


def set_published(deck: Presentation, published: bool) -> Presentation:
    if published:
        if deck.source == Source.PDF and not (deck.pdf_file and deck.page_count):
            raise ValidationError({"pdf": ["pdf_missing"]})
        deck.status = Status.PUBLISHED
        deck.published_at = deck.published_at or timezone.now()
    else:
        deck.status = Status.DRAFT
    deck.save(update_fields=["status", "published_at", "updated_at"])
    return deck
