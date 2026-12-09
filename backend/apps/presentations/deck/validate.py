"""Yangi (registry) type'lardagi JSON tekshiruvi. Format eski `deck_rules` bilan bir xil:
`{"slides.3.items.2.text": ["too_long"], "slides": ["too_few"]}` — matnni frontend tanlaydi
(chegaralar `slide-types/` dan).

Yangi type'lar bo'linmaydi: chegaradan oshsa xato (`too_many`).
"""

from typing import Annotated, Any, Union

from pydantic import Field, TypeAdapter, ValidationError

from ..deck_rules import _add, _pydantic_errors
from ..deck_schemas import DECK_SLIDE_TYPES
from ..sanitize import strip_html_deep
from .registry import ENDING, FIRST, LAST, MAX_SLIDES, MIN_SLIDES, REGISTRY

DESIGN_SLIDE = Annotated[
    Union[tuple(item.schema for item in REGISTRY.values())],  # noqa: UP007 — dinamik union
    Field(discriminator="type"),
]
ADAPTER: TypeAdapter = TypeAdapter(DESIGN_SLIDE)

# Faqat yangi tizimdagi type'lar (eski shablonda chizilmaydi).
NEW_ONLY = frozenset(REGISTRY) - frozenset(DECK_SLIDE_TYPES)
# Faqat eski shablondagi type'lar (yangi shablonda hali yo'q).
LEGACY_ONLY = frozenset(DECK_SLIDE_TYPES) - frozenset(REGISTRY)


def _type_of(slide: Any) -> str | None:
    kind = slide.get("type") if isinstance(slide, dict) else None
    return kind if kind in REGISTRY else None


def _clean(slide: Any) -> Any:
    """HTML teglari olib tashlanadi; kod maydonlari (`raw_fields`) bundan mustasno — kodda
    `<int>` oddiy matn. Ular PPTX'ga oddiy matn bo'lib yoziladi."""
    kind = _type_of(slide)
    raw = REGISTRY[kind].raw_fields if kind else ()
    if not raw:
        return strip_html_deep(slide)
    return {key: value if key in raw else strip_html_deep(value) for key, value in slide.items()}


def validate_design(raw: Any) -> tuple[list[dict], dict[str, list[str]]]:
    if not isinstance(raw, dict):
        return [], {"deck": ["invalid_type"]}
    slides_raw = raw.get("slides")
    if not isinstance(slides_raw, list):
        return [], {"slides": ["required" if slides_raw is None else "invalid_type"]}
    slides_raw = [_clean(slide) for slide in slides_raw]

    errors: dict[str, list[str]] = {}
    slides: list[dict] = []
    for index, item in enumerate(slides_raw):
        try:
            model = ADAPTER.validate_python(item)
        except ValidationError as exc:
            _pydantic_errors(index, item, exc, errors)
            continue
        slides.append(model.model_dump(mode="json", exclude_none=True))

    count = len(slides_raw)
    if count < MIN_SLIDES:
        _add(errors, "slides", "too_few")
    elif count > MAX_SLIDES:
        _add(errors, "slides", "too_many")
    if count:
        if _type_of(slides_raw[0]) not in (None, FIRST):
            _add(errors, "slides.0.type", "first_must_be_title")
        for index, item in enumerate(slides_raw[:-1]):
            if _type_of(item) == ENDING:
                _add(errors, f"slides.{index}.type", "ending_only_last")
        # Yakuniy slayd oxirida bo'lsa, xulosa undan oldingi slayd.
        last = count - 2 if count > 1 and _type_of(slides_raw[-1]) == ENDING else count - 1
        if _type_of(slides_raw[last]) not in (None, LAST):
            _add(errors, f"slides.{last}.type", "last_must_be_summary")
    return slides, errors


def uses_new_types(raw: Any) -> bool:
    slides = raw.get("slides") if isinstance(raw, dict) else None
    if not isinstance(slides, list):
        return False
    return any(isinstance(s, dict) and s.get("type") in NEW_ONLY for s in slides)
