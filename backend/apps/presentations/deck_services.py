"""Shablonli (JSON) va PDF taqdimotlar: yaratish, yangilash, ochiq ko'rinish.

Mavjud PDF yuklash mantiqi (`services.begin_pdf_upload` …) va fayl o'chirish
(`services.delete_presentation`) shu modelga ham ishlaydi."""

import uuid

from django.db.models import Count, Q, QuerySet
from django.utils import timezone
from django.utils.text import slugify
from rest_framework.exceptions import ValidationError

from apps.content.models import Subject

from .deck_rules import validate_deck
from .deck_templates import TEMPLATE_IDS
from .models import Presentation, Source, Status

MAX_TOPIC = 200


def _slug(topic: str) -> str:
    base = slugify(topic)[:60].strip("-") or "taqdimot"
    return f"{base}-{uuid.uuid4().hex[:8]}"


def public_decks() -> QuerySet[Presentation]:
    """Saytda ochiq: JSON (slaydlari bor) yoki fayli yuklangan PDF; faqat nashr qilingan."""
    return Presentation.objects.filter(status=Status.PUBLISHED).filter(
        Q(source=Source.JSON) | Q(source=Source.PDF, page_count__gt=0)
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


def validate_template(template_id: str) -> None:
    if template_id not in TEMPLATE_IDS:
        raise ValidationError({"template_id": ["unknown_template"]})


def create_deck(user, data: dict) -> Presentation:
    errors = validate_meta(data)
    if errors:
        raise ValidationError(errors)
    fields = {
        "topic": data["topic"],
        "title": data["topic"][:200],
        "slug": _slug(data["topic"]),
        "subject_slug": data["subject"],
        "grade": data["grade"],
        "source": data["source"],
        "status": Status.PUBLISHED,
        "published_at": timezone.now(),
        "created_by": user,
    }
    if data["source"] == Source.JSON:
        validate_template(data.get("template_id", ""))
        fields.update(template_id=data["template_id"], slides=clean_deck(data.get("deck")))
    return Presentation.objects.create(**fields)


def update_deck(deck: Presentation, data: dict) -> Presentation:
    if "subject" in data:
        errors = validate_meta({"subject": data["subject"]})
        if errors:
            raise ValidationError(errors)
        deck.subject_slug = data["subject"]
    if "grade" in data:
        deck.grade = data["grade"]
    if "topic" in data:
        deck.topic, deck.title = data["topic"], data["topic"][:200]
    if "template_id" in data:
        if deck.source != Source.JSON:
            raise ValidationError({"template_id": ["not_json_source"]})
        validate_template(data["template_id"])
        deck.template_id = data["template_id"]
    if "deck" in data:
        if deck.source != Source.JSON:
            raise ValidationError({"deck": ["not_json_source"]})
        deck.slides = clean_deck(data["deck"])
    deck.save()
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
