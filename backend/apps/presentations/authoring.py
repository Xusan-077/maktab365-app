"""Taqdimot yaratish va yangilash — barcha manbalar uchun yagona kirish (`create`, `update`).

`template`/`html` — `services.create_presentation` (darslik mavzusiga bog'langan qoralama).
`json` (PPTX shablon) va `pdf` — shu yerda: darslik mavzusi yoki erkin mavzu (fan+sinf+nom),
darhol nashr qilinadi. PDF yuklash, nashr va o'chirish — `services` da."""

import uuid

from django.db import IntegrityError, transaction
from django.utils import timezone
from django.utils.text import slugify
from rest_framework.exceptions import ValidationError

from apps.content.models import PdfBookChapter, Subject

from . import pptx_services, services
from .deck.validate import NEW_ONLY, uses_new_types, validate_design
from .deck_rules import validate_deck
from .models import PptxTemplate, Presentation, RenderStatus, Source, Status, TemplateKind
from .rules import validate_slides
from .services import PresentationExists
from .themes import subject_theme

MAX_TOPIC = 200


def _slug(topic: str) -> str:
    base = slugify(topic)[:60].strip("-") or "taqdimot"
    return f"{base}-{uuid.uuid4().hex[:8]}"


def validate_meta(data: dict) -> dict[str, list[str]]:
    errors: dict[str, list[str]] = {}
    if not Subject.objects.filter(slug=data["subject"]).exists():
        errors["subject"] = ["not_found"]
    return errors


def validate_for(raw, template: PptxTemplate | None) -> tuple[list[dict], dict[str, list[str]]]:
    """Shablon turiga qarab: `design` — registry type'lari (`deck/validate.py`), `legacy` — eski
    8 type (`deck_rules`). Eski shablonda yangi type — `slides.N.type: layout_missing:content`.
    Shablon berilmasa: JSON'da yangi type bo'lsa yangi qoidalar, aks holda eski."""
    design = template.kind == TemplateKind.DESIGN if template is not None else uses_new_types(raw)
    if design:
        return validate_design(raw)
    slides, errors = validate_deck(raw)
    items = raw.get("slides") if isinstance(raw, dict) else None
    for index, item in enumerate(items if isinstance(items, list) else []):
        if isinstance(item, dict) and item.get("type") in NEW_ONLY:
            errors[f"slides.{index}.type"] = ["layout_missing:content"]
    return slides, errors


def clean_deck(raw, template: PptxTemplate | None) -> list[dict]:
    slides, errors = validate_for(raw, template)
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


def create(user, data: dict) -> Presentation:
    """Har qanday manba (`PresentationCreateSerializer` tekshirgan ma'lumot)."""
    if data["source"] in (Source.TEMPLATE, Source.HTML):
        return services.create_presentation(user, data)
    return _create_deck(user, data)


def _create_deck(user, data: dict) -> Presentation:
    topic = data.get("topic") or data.get("title") or ""
    if data.get("chapter_id"):
        chapter = get_chapter(data["chapter_id"])
        if _chapter_taken(chapter):
            raise PresentationExists()
        meta = _chapter_meta(chapter)
        if topic:
            meta["topic"] = topic
    else:
        errors = validate_meta(data)
        if errors:
            raise ValidationError(errors)
        meta = {
            "subject_slug": data["subject"],
            "grade": data["grade"],
            "topic": topic,
            "subject": subject_theme(data["subject"]),
        }
    if data.get("base_theme"):
        meta["subject"] = data["base_theme"]
    fields = {
        **meta,
        "title": (data.get("title") or meta["topic"])[:200],
        "slug": _slug(meta["topic"]),
        "theme_override": data.get("theme_override") or "",
        "source": data["source"],
        "status": Status.PUBLISHED,
        "published_at": timezone.now(),
        "created_by": user,
    }
    if data["source"] == Source.JSON:
        fields["pptx_template"] = get_pptx_template(data["pptx_template"])
        fields["slides"] = clean_deck(data.get("deck"), fields["pptx_template"])
    deck = _save_unique(Presentation(**fields), create=True)
    if deck.pptx_template_id:
        pptx_services.queue_render(deck)
    return deck


def update(deck: Presentation, data: dict) -> Presentation:
    """Har qanday manba (`PresentationUpdateSerializer`). Manbaga tegishli bo'lmagan `deck` va
    `pptx_template` — 400 `not_json_source`; `template` bo'lmagan manbada `slides` e'tiborsiz."""
    for key in ("pptx_template", "deck"):
        if key in data and deck.source != Source.JSON:
            raise ValidationError({key: ["not_json_source"]})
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
    if "title" in data:
        deck.title = data["title"]
    if "base_theme" in data:
        deck.subject = data["base_theme"]
    if "theme_override" in data:
        deck.theme_override = data["theme_override"]
    if "slides" in data and deck.source == Source.TEMPLATE:
        slides, errors = validate_slides(data["slides"], publish=deck.status == Status.PUBLISHED)
        if errors:
            raise ValidationError(errors)
        deck.slides = slides
    rerender = False
    if data.get("pptx_template"):
        template = get_pptx_template(data["pptx_template"])
        rerender = template.pk != deck.pptx_template_id
        deck.pptx_template = template
        if rerender and "deck" not in data:  # mavjud slaydlar yangi shablon turiga mosmi
            deck.slides = clean_deck({"slides": deck.slides}, template)
    if "deck" in data:
        slides = clean_deck(data["deck"], deck.pptx_template)
        rerender = rerender or slides != deck.slides
        deck.slides = slides
    _save_unique(deck, create=False)
    if deck.pptx_template_id and (rerender or deck.render_status == RenderStatus.NONE):
        pptx_services.queue_render(deck)
    return deck
