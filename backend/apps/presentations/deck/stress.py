"""Eng og'ir holat: har matn — chegarasigacha, har ro'yxat — eng ko'p elementli.

Testlar va vizual tekshiruv uchun: shu taqdimotlar ham hech qayerda sig'may qolmasligi kerak.
Type'lar ko'p — bir nechta taqdimotga bo'linadi (`extreme_decks`).
"""

from .kinds.code import MAX_LINE, MAX_LINES
from .registry import ENDING, FIRST, LAST, MAX_SLIDES, MIN_SLIDES, REGISTRY

WORDS = (
    "Buyuk geografik kashfiyotlar davrida yevropalik dengizchilar yangi savdo yo'llarini "
    "qidirib okeanlar bo'ylab uzoq va xavfli safarlarga chiqdilar hamda xaritalarni boyitdilar "
)
# Formula maydonlari: haqiqiy LaTeX bo'laklari chegaragacha takrorlanadi.
FORMULA_TERMS = (r"\frac{a_{1}+b^{2}}{c}", r"\sqrt{x^{2}+y^{2}}", r"\alpha\cdot\beta", "k_{n}")


def long_text(length: int) -> str:
    text = (WORDS * (length // len(WORDS) + 2))[:length]
    return text.rstrip() + ("." if len(text.rstrip()) < length else "")


def long_formula(length: int) -> str:
    out = FORMULA_TERMS[0]
    index = 1
    while True:
        term = FORMULA_TERMS[index % len(FORMULA_TERMS)]
        if len(out) + 3 + len(term) > length:
            return out
        out += " + " + term
        index += 1


def long_code() -> str:
    line = "value = compute(alpha, beta) + offset  # izoh: hisoblash qatori"
    line = (line + " " * MAX_LINE)[:MAX_LINE].rstrip()
    return "\n".join(("    " * (i % 3) + line)[:MAX_LINE] for i in range(MAX_LINES))


def _value(node: dict, defs: dict):
    if "$ref" in node:
        return _value(defs[node["$ref"].split("/")[-1]], defs)
    if "anyOf" in node:
        real = next(option for option in node["anyOf"] if option.get("type") != "null")
        if real.get("pattern"):  # rasm kaliti: yuklanmagan
            return None
        return _value(real, defs)
    kind = node.get("type")
    if "const" in node:
        return node["const"]
    if kind == "string":
        if "enum" in node:
            return node["enum"][0]
        if node.get("examples"):  # LaTeX
            return long_formula(node.get("maxLength", 40))
        return long_text(node.get("maxLength", 40))
    if kind in ("integer", "number"):
        return min(node.get("maximum", 100), 100)
    if kind == "boolean":
        return True
    if kind == "array":
        return [_value(node["items"], defs) for _ in range(node.get("maxItems", 3))]
    if kind == "object":
        return {name: _value(child, defs) for name, child in node.get("properties", {}).items()}
    raise ValueError(kind)


def _fix(name: str, slide: dict) -> dict:
    """Umumiy qoidaga sig'maydigan maydonlar (gapda `___`, kod qatorlari)."""
    if name == "fill_blanks":
        for item in slide["sentences"]:
            item["text"] = item["text"][: -len(" ___")] + " ___"
    if name == "code":
        slide["code"] = long_code()
    if name == "labeled_diagram":
        for index, label in enumerate(slide["labels"]):
            label["x"] = label["y"] = 10 + 10 * index
    return slide


def extreme_slide(name: str) -> dict:
    tree = REGISTRY[name].schema.model_json_schema()
    slide = _value(tree, tree.get("$defs", {}))
    slide["type"] = name
    return _fix(name, slide)


def extreme_decks() -> list[dict]:
    """Barcha type'lar eng og'ir holatda, har biri 10–16 slaydli taqdimotlarda."""
    middle = [name for name in REGISTRY if name not in (FIRST, LAST, ENDING)]
    size = MAX_SLIDES - 2
    decks = []
    for start in range(0, len(middle), size):
        chunk = middle[start : start + size]
        slides = [extreme_slide(FIRST), *(extreme_slide(n) for n in chunk), extreme_slide(LAST)]
        while len(slides) < MIN_SLIDES:
            slides.insert(-1, extreme_slide(middle[len(slides) % len(middle)]))
        decks.append({"topic": f"Stress {len(decks) + 1}", "slides": slides})
    decks[-1]["slides"].append(extreme_slide(ENDING))  # yakuniy slayd — oxirgi taqdimot oxirida
    return decks


def extreme_deck() -> dict:
    return extreme_decks()[0]
