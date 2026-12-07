"""Eng og'ir holat: har matn — chegarasigacha, har ro'yxat — eng ko'p elementli.

Testlar va vizual tekshiruv uchun: shu taqdimot ham hech qayerda sig'may qolmasligi kerak.
"""

from .registry import FIRST, LAST, MIN_SLIDES, REGISTRY

WORDS = (
    "Buyuk geografik kashfiyotlar davrida yevropalik dengizchilar yangi savdo yo'llarini "
    "qidirib okeanlar bo'ylab uzoq va xavfli safarlarga chiqdilar hamda xaritalarni boyitdilar "
)


def long_text(length: int) -> str:
    text = (WORDS * (length // len(WORDS) + 2))[:length]
    return text.rstrip() + ("." if len(text.rstrip()) < length else "")


def _value(node: dict, defs: dict):
    if "$ref" in node:
        return _value(defs[node["$ref"].split("/")[-1]], defs)
    if "anyOf" in node:
        real = next(option for option in node["anyOf"] if option.get("type") != "null")
        return _value(real, defs)
    kind = node.get("type")
    if "const" in node:
        return node["const"]
    if kind == "string":
        return long_text(node.get("maxLength", 40))
    if kind == "integer":
        return node.get("maximum", 0)
    if kind == "array":
        return [_value(node["items"], defs) for _ in range(node.get("maxItems", 3))]
    if kind == "object":
        return {name: _value(child, defs) for name, child in node.get("properties", {}).items()}
    raise ValueError(kind)


def extreme_slide(name: str) -> dict:
    tree = REGISTRY[name].schema.model_json_schema()
    slide = _value(tree, tree.get("$defs", {}))
    slide["type"] = name
    return slide


def extreme_deck() -> dict:
    middle = [name for name in REGISTRY if name not in (FIRST, LAST)]
    slides = [extreme_slide(FIRST), *(extreme_slide(n) for n in middle), extreme_slide(LAST)]
    while len(slides) < MIN_SLIDES:
        slides.insert(-1, extreme_slide(middle[len(slides) % len(middle)]))
    return {"topic": "Stress", "slides": slides}
