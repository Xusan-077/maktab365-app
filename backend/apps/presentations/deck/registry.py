"""Yagona registry: type nomi → (schema, renderer, namuna JSON, fon turi, bosqich).

Validatsiya (`validate.py`), chizish (`render.py`) va admin API (`slide-types/` — namuna JSON va
belgi chegaralari) shu ro'yxatdan quriladi. Frontend type ro'yxatini o'zi yozmaydi.
"""

from collections.abc import Callable
from dataclasses import dataclass
from typing import Any

from .kinds import (
    cards_4,
    comparison_2,
    definition,
    quiz,
    subtitle_description,
    summary,
    timeline,
    title,
)

MIN_SLIDES = 10
MAX_SLIDES = 16
FIRST, LAST = "title", "summary"


@dataclass(frozen=True)
class SlideType:
    name: str
    schema: type
    render: Callable
    sample: dict
    background: str  # "title" | "content"
    stage: int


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
)

REGISTRY: dict[str, SlideType] = {
    module.NAME: SlideType(
        module.NAME, module.Schema, module.render, module.SAMPLE, module.BACKGROUND, stage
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
    elif kind == "integer":
        entry |= {"kind": "number", "min": node.get("minimum"), "max": node.get("maximum")}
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
    """Maydon chegaralari: `{path, kind: text|list|number, min, max, required}`.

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
