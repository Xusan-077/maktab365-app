"""Yagona registry: type nomi → (schema, renderer, namuna JSON, fon turi, bosqich).

Validatsiya (`validate.py`), chizish (`render.py`) va admin API (`slide-types/` — namuna JSON va
belgi chegaralari) shu ro'yxatdan quriladi. Frontend type ro'yxatini o'zi yozmaydi.
"""

from collections.abc import Callable
from dataclasses import dataclass
from typing import Any

from .kinds import (
    bar_chart,
    before_after,
    cards_2x2,
    cards_3,
    cards_4,
    cause_effect,
    code,
    comparison_2,
    comparison_3,
    cycle,
    definition,
    did_you_know,
    discussion,
    ending,
    facts,
    fill_blanks,
    formula,
    full_image,
    image_compare,
    image_gallery,
    image_points,
    image_quiz,
    image_steps,
    image_text,
    key_takeaway,
    labeled_diagram,
    line_chart,
    person_profile,
    pie_chart,
    plan,
    points,
    process_steps,
    pros_cons,
    pyramid,
    quiz,
    quote,
    solution_steps,
    statistics,
    subtitle_description,
    summary,
    task,
    timeline,
    title,
    true_false,
    vertical_timeline,
    vocabulary,
)

MIN_SLIDES = 10
MAX_SLIDES = 16
FIRST, LAST, ENDING = "title", "summary", "ending"
# `ENDING` — ixtiyoriy yakuniy slayd: faqat eng oxirida, undan oldin `LAST` (summary) turadi.


@dataclass(frozen=True)
class SlideType:
    name: str
    schema: type
    render: Callable
    sample: dict
    background: str  # "title" | "content"
    stage: int  # 1–3 — reja bosqichlari, 4 — fanlar uchun, 0 — eski JSON bilan moslik
    raw_fields: tuple[str, ...] = ()  # HTML tozalanmaydigan maydonlar (kod)


# (modul, bosqich). Tartib — admin paneldagi tartib.
MODULES = (
    (title, 1),
    (subtitle_description, 1),
    (definition, 1),
    (cards_4, 1),
    (comparison_2, 1),
    (timeline, 1),
    (quiz, 1),
    (summary, 1),
    (ending, 1),
    (cards_2x2, 2),
    (cards_3, 2),
    (quote, 2),
    (key_takeaway, 2),
    (comparison_3, 2),
    (pros_cons, 2),
    (cause_effect, 2),
    (before_after, 2),
    (vertical_timeline, 2),
    (process_steps, 2),
    (cycle, 2),
    (pyramid, 2),
    (statistics, 2),
    (image_text, 2),
    (bar_chart, 3),
    (line_chart, 3),
    (pie_chart, 3),
    (image_gallery, 3),
    (full_image, 3),
    (person_profile, 3),
    (labeled_diagram, 3),
    (image_points, 3),
    (image_compare, 3),
    (image_steps, 3),
    (image_quiz, 3),
    (plan, 4),
    (formula, 4),
    (solution_steps, 4),
    (task, 4),
    (discussion, 4),
    (fill_blanks, 4),
    (true_false, 4),
    (did_you_know, 4),
    (vocabulary, 4),
    (code, 4),
    (points, 0),
    (facts, 0),
)

REGISTRY: dict[str, SlideType] = {
    module.NAME: SlideType(
        module.NAME,
        module.Schema,
        module.render,
        module.SAMPLE,
        module.BACKGROUND,
        stage,
        getattr(module, "RAW_FIELDS", ()),
    )
    for module, stage in MODULES
}


# --- Chegaralar (admin «Namuna JSON» jadvali va xato matnlari uchun) ---


def _resolve(node: dict, defs: dict) -> dict:
    if "$ref" in node:
        return _resolve(defs[node["$ref"].split("/")[-1]], defs)
    options = node.get("anyOf")
    if options:  # `X | None` — None bo'lmagan variant
        real = [option for option in options if option.get("type") != "null"]
        if len(real) == 1:
            return {**_resolve(real[0], defs), **{k: v for k, v in node.items() if k != "anyOf"}}
    return node


def _walk(node: dict, defs: dict, path: str, required: bool, out: list[dict]) -> None:
    node = _resolve(node, defs)
    kind = node.get("type")
    entry: dict[str, Any] = {"path": path, "required": required}
    if kind == "string":
        if "const" in node or "enum" in node:
            return
        entry |= {"kind": "text", "min": node.get("minLength"), "max": node.get("maxLength")}
        out.append(entry)
    elif kind in ("integer", "number"):
        low = node.get("minimum", node.get("exclusiveMinimum"))
        entry |= {"kind": "number", "min": low, "max": node.get("maximum")}
        out.append(entry)
    elif kind == "boolean":
        entry |= {"kind": "boolean", "min": None, "max": None}
        out.append(entry)
    elif kind == "array":
        entry |= {"kind": "list", "min": node.get("minItems"), "max": node.get("maxItems")}
        out.append(entry)
        _walk(node["items"], defs, f"{path}.*", True, out)
    elif kind == "object":
        needed = set(node.get("required", []))
        for name, child in node.get("properties", {}).items():
            if name == "type":
                continue
            _walk(child, defs, f"{path}.{name}" if path else name, name in needed, out)


def limits(schema: type) -> list[dict]:
    """Maydon chegaralari: `{path, kind: text|list|number|boolean, min, max, required}`.

    `path` — nuqtali yo'l, ro'yxat elementi `*` (`items.*.text`)."""
    tree = schema.model_json_schema()
    out: list[dict] = []
    _walk(tree, tree.get("$defs", {}), "", True, out)
    return out


def sample_deck() -> dict:
    """To'liq namuna taqdimot (10 slayd): barcha type'lar va kam elementli variantlar."""
    samples = {name: item.sample for name, item in REGISTRY.items()}
    three_cards = {**samples["cards_4"], "title": "Yangi yerlar", "items": [
        {"title": "Amerika", "text": "Ikki materik — Shimoliy va Janubiy Amerika."},
        {"title": "Tinch okeani", "text": "Eng katta okean Yevropa xaritalariga tushdi."},
        {"title": "Afrika", "text": "Janubiy qirg'oqlari to'liq o'rganildi."},
    ]}  # fmt: skip
    three_events = {**samples["timeline"], "title": "Vasko da Gama safari",
                    "events": samples["timeline"]["events"][:3]}  # fmt: skip
    order = ["title", "subtitle_description", "definition", "cards_4", "comparison_2",
             "timeline", "quiz"]  # fmt: skip
    slides = [samples[name] for name in order]
    slides[6:6] = [three_cards, three_events]
    slides.append(samples["summary"])
    return {"topic": "Buyuk geografik kashfiyotlar", "slides": slides}


def describe() -> dict:
    """`GET admin/presentations/slide-types/` javobi."""
    return {
        "min_slides": MIN_SLIDES,
        "max_slides": MAX_SLIDES,
        "first": FIRST,
        "last": LAST,
        "types": [
            {
                "type": item.name,
                "stage": item.stage,
                "background": item.background,
                "sample": item.sample,
                "fields": limits(item.schema),
            }
            for item in REGISTRY.values()
        ],
    }
