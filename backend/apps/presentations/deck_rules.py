"""Shablonli taqdimotni tekshirish. Natija: yo'l → barqaror kodlar (frontend i18n tanlaydi):

`{"slides.4.items": ["too_many"], "slides": ["too_few"], "slides.0.type": ["first_must_be_title"]}`.
Frontend zod (`lib/template-decks/schema.ts`) bir xil yo'l va kodlarni beradi; kontrakt fixture:
`contracts/fixtures/template-deck-rules.json`.
"""

from typing import Any

from pydantic import TypeAdapter, ValidationError

from .deck_schemas import DECK_SLIDE_TYPES, MAX_SLIDES, MIN_SLIDES, DeckSlide
from .sanitize import strip_html_deep

SLIDE_ADAPTER: TypeAdapter = TypeAdapter(DeckSlide)

_CODES = {
    "missing": "required",
    "string_too_short": "required",
    "string_too_long": "too_long",
    "too_short": "too_few",
    "too_long": "too_many",
    "extra_forbidden": "unknown_field",
    "union_tag_invalid": "unknown_type",
    "union_tag_not_found": "type_required",
    "greater_than_equal": "out_of_range",
    "less_than_equal": "out_of_range",
    "greater_than": "out_of_range",
    "less_than": "out_of_range",
    "string_pattern_mismatch": "invalid_asset",  # rasm kaliti (`asset_id`)
    "literal_error": "invalid_choice",
    # O'z kodlari (`PydanticCustomError`) o'zgarishsiz o'tadi: invalid_formula, length_mismatch,
    # blank_missing, too_many_lines, line_too_long.
}
_TYPE_ERRORS = {
    "string_type",
    "list_type",
    "dict_type",
    "model_type",
    "model_attributes_type",
    "int_type",
    "int_parsing",
    "bool_type",
    "bool_parsing",
    "float_type",
    "float_parsing",
    "finite_number",
}


def _add(errors: dict[str, list[str]], path: str, code: str) -> None:
    codes = errors.setdefault(path, [])
    if code not in codes:
        codes.append(code)


def _code(kind: str, path: list[str]) -> str:
    code = "invalid_type" if kind in _TYPE_ERRORS else _CODES.get(kind, kind)
    # Quiz variantlari aynan 4 ta: kam ham, ko'p ham bir xil xabar.
    if path and path[-1] == "options" and code in ("too_few", "too_many"):
        return "exact_count"
    return code


def _pydantic_errors(index: int, raw: Any, exc: ValidationError, errors: dict) -> None:
    tag = raw.get("type") if isinstance(raw, dict) else None
    for error in exc.errors():
        loc = [str(part) for part in error["loc"]]
        # Discriminated union yo'liga slayd tegini qo'shadi (`points`): u maydon emas.
        if loc and loc[0] == tag and error["type"] != "union_tag_invalid":
            loc = loc[1:]
        if error["type"].startswith("union_tag"):
            loc = ["type"]
        _add(errors, ".".join(["slides", str(index), *loc]), _code(error["type"], loc))


def _type_of(slide: Any) -> str | None:
    """Ma'lum tur bo'lsa nomi (noma'lum tur alohida `unknown_type` xatosini beradi)."""
    kind = slide.get("type") if isinstance(slide, dict) else None
    return kind if kind in DECK_SLIDE_TYPES else None


def validate_deck(raw: Any) -> tuple[list[dict], dict[str, list[str]]]:
    """`raw` — `slides` ro'yxati bo'lgan JSON (`{"slides": [...]}`). HTML tozalanadi.

    Qaytaradi: (normallashtirilgan slaydlar, xatolar). Xato bo'lsa slaydlar to'liq emas."""
    if not isinstance(raw, dict):
        return [], {"deck": ["invalid_type"]}
    slides_raw = raw.get("slides")
    if not isinstance(slides_raw, list):
        return [], {"slides": ["required" if slides_raw is None else "invalid_type"]}
    slides_raw = strip_html_deep(slides_raw)

    errors: dict[str, list[str]] = {}
    slides: list[dict] = []
    for index, item in enumerate(slides_raw):
        try:
            model = SLIDE_ADAPTER.validate_python(item)
        except ValidationError as exc:
            _pydantic_errors(index, item, exc, errors)
            continue
        slide = model.model_dump(mode="json", exclude_none=True)
        if slide["type"] == "table":
            width = len(slide["columns"])
            for row_index, row in enumerate(slide["rows"]):
                if len(row) != width:
                    _add(errors, f"slides.{index}.rows.{row_index}", "row_length_mismatch")
        slides.append(slide)

    count = len(slides_raw)
    if count < MIN_SLIDES:
        _add(errors, "slides", "too_few")
    elif count > MAX_SLIDES:
        _add(errors, "slides", "too_many")
    if count:
        first, last = slides_raw[0], slides_raw[-1]
        if _type_of(first) not in (None, "title"):
            _add(errors, "slides.0.type", "first_must_be_title")
        if _type_of(last) not in (None, "summary"):
            _add(errors, f"slides.{count - 1}.type", "last_must_be_summary")
    return slides, errors
