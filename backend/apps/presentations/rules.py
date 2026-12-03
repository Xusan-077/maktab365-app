"""Slaydlar to'plamini tekshirish: har slayd sxemasi, so'z chegarasi va to'plam qoidalari.

Natija `details` uchun yo'l → kodlar lug'ati:
`{"slides.3.questions.0.answer": ["answer_out_of_range"], "slides": ["deck_too_short"]}`.
Kodlar barqaror (frontend i18n tanlaydi). So'z sanash va chegaralar frontend
`src/lib/presentations/{word-count,deck-rules}.ts` (muharrir bosqichi) bilan bir xil; umumiy
holatlar `contracts/fixtures/presentation-rules.json`.
"""

import re
from typing import Any

from pydantic import ValidationError

from .sanitize import strip_html_deep
from .schemas import INTERACTIVE_TYPES, SLIDE_ADAPTER

MIN_SLIDES = 12
MAX_SLIDES = 14
DRAFT_MAX_SLIDES = 30
MAX_WORDS_PER_SLIDE = 120

# Ekranda so'z sifatida o'qilmaydigan maydonlar (identifikator, URL, formula, ifoda).
NON_TEXT_KEYS = frozenset(
    {"id", "type", "key", "shape", "expr", "image_url", "practice_link", "next_topic_link"}
    | {"formula_latex", "unit"}
)
_MATH = re.compile(r"(?<!\\)\$.*?(?<!\\)\$", re.DOTALL)

# Pydantic xato turi → barqaror kod.
_PYDANTIC_CODES = {
    "missing": "required",
    "string_too_short": "required",
    "string_too_long": "too_long",
    "string_pattern_mismatch": "invalid_format",
    "string_type": "invalid_type",
    "too_short": "too_few",
    "too_long": "too_many",
    "extra_forbidden": "unknown_field",
    "union_tag_invalid": "unknown_type",
    "union_tag_not_found": "type_required",
    "literal_error": "invalid_choice",
    "greater_than": "out_of_range",
    "greater_than_equal": "out_of_range",
    "less_than": "out_of_range",
    "less_than_equal": "out_of_range",
    "int_parsing": "invalid_type",
    "int_type": "invalid_type",
    "float_parsing": "invalid_type",
    "float_type": "invalid_type",
    "bool_type": "invalid_type",
    "bool_parsing": "invalid_type",
    "list_type": "invalid_type",
    "tuple_type": "invalid_type",
    "dict_type": "invalid_type",
    "model_type": "invalid_type",
    "model_attributes_type": "invalid_type",
}


def count_words(text: str) -> int:
    """So'z — kamida bitta harf yoki raqami bor bo'shliqsiz bo'lak; `$…$` formula bitta so'z."""
    text = _MATH.sub(" M ", text)
    return sum(1 for token in text.split() if any(ch.isalnum() for ch in token))


def slide_words(value: Any, key: str | None = None) -> int:
    if key in NON_TEXT_KEYS:
        return 0
    if isinstance(value, str):
        return count_words(value)
    if isinstance(value, list | tuple):
        return sum(slide_words(item) for item in value)
    if isinstance(value, dict):
        return sum(slide_words(item, name) for name, item in value.items())
    return 0


def _add(errors: dict[str, list[str]], path: str, code: str) -> None:
    codes = errors.setdefault(path, [])
    if code not in codes:
        codes.append(code)


def _pydantic_errors(index: int, raw: dict, exc: ValidationError, errors: dict) -> None:
    tag = raw.get("type") if isinstance(raw, dict) else None
    for error in exc.errors():
        loc = list(error["loc"])
        # Discriminated union yo'liga teg qo'shadi (`quiz`, `circle`): ular maydon emas.
        # Slayd tegi faqat birinchi element: `title` slaydining `title` maydoni yo'qolmasin.
        if loc and loc[0] == tag:
            loc = loc[1:]
        loc = [part for part in loc if part not in ("circle", "rect", "polygon")]
        if error["type"].startswith("union_tag"):
            loc = ["type"]
        path = ".".join(["slides", str(index), *map(str, loc)])
        _add(errors, path, _PYDANTIC_CODES.get(error["type"], error["type"]))


def validate_slides(raw: Any, *, publish: bool) -> tuple[list[dict], dict[str, list[str]]]:
    """HTML'ni tozalaydi, har slaydni tekshiradi; `publish=True` da to'plam qoidalari ham.

    Qaytaradi: (normallashtirilgan slaydlar, xatolar). Xato bo'lsa slaydlar ro'yxati to'liq emas.
    """
    errors: dict[str, list[str]] = {}
    if not isinstance(raw, list):
        return [], {"slides": ["invalid_type"]}
    raw = strip_html_deep(raw)
    if len(raw) > DRAFT_MAX_SLIDES:
        return [], {"slides": ["too_many"]}

    slides: list[dict] = []
    seen: dict[str, int] = {}
    for index, item in enumerate(raw):
        try:
            model = SLIDE_ADAPTER.validate_python(item)
        except ValidationError as exc:
            _pydantic_errors(index, item, exc, errors)
            continue
        slide = model.model_dump(mode="json", exclude_none=True)
        if slide_words(slide) > MAX_WORDS_PER_SLIDE:
            _add(errors, f"slides.{index}", "too_many_words")
        if slide["id"] in seen:
            _add(errors, f"slides.{index}.id", "duplicate_id")
        seen.setdefault(slide["id"], index)
        slides.append(slide)

    if publish:
        _deck_rules(raw, errors)
    return slides, errors


def _deck_rules(raw: list, errors: dict[str, list[str]]) -> None:
    count = len(raw)
    if count < MIN_SLIDES:
        _add(errors, "slides", "deck_too_short")
    elif count > MAX_SLIDES:
        _add(errors, "slides", "deck_too_long")
    if not count:
        return
    types = [item.get("type") if isinstance(item, dict) else None for item in raw]
    if types[0] != "title":
        _add(errors, "slides.0.type", "first_slide_must_be_title")
    if types[-1] != "goodbye":
        _add(errors, f"slides.{count - 1}.type", "last_slide_must_be_goodbye")
    for index, slide_type in enumerate(types[1:-1], start=1):
        if slide_type == "title":
            _add(errors, f"slides.{index}.type", "title_only_first")
        elif slide_type == "goodbye":
            _add(errors, f"slides.{index}.type", "goodbye_only_last")
    if not INTERACTIVE_TYPES.intersection(types):
        _add(errors, "slides", "interactive_required")
    if "quiz" not in types:
        _add(errors, "slides", "quiz_required")
