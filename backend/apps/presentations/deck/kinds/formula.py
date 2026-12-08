"""Formula (LaTeX, rasm bo'lib chiziladi) va belgilarning izohi."""

from typing import Annotated, Literal

from pydantic import Field

from .. import typography as typo
from ..canvas import Canvas
from ..geometry import Box, centered_offset
from . import Heading, Strict, optional_text, text
from ._parts import latex

NAME = "formula"
BACKGROUND = "content"


class Symbol(Strict):
    symbol: latex(30)
    meaning: text(50)


class Schema(Strict):
    type: Literal["formula"]
    title: Heading
    formula: latex(200)
    text: optional_text(200) = None
    symbols: Annotated[list[Symbol], Field(max_length=4)] = []


SAMPLE = {
    "type": "formula",
    "title": "Kvadrat tenglama ildizlari",
    "formula": r"x_{1,2} = \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}",
    "text": "Diskriminant manfiy bo'lmasa, tenglama haqiqiy ildizlarga ega.",
    "symbols": [
        {"symbol": "a, b, c", "meaning": "tenglama koeffitsiyentlari, a ≠ 0"},
        {"symbol": r"D = b^2 - 4ac", "meaning": "diskriminant"},
    ],
}


def render(ctx: Canvas, slide: dict) -> None:
    body = ctx.heading(slide["title"])
    style = ctx.style
    symbols = slide.get("symbols") or []
    explanation = slide.get("text")
    formula_h = body.h * ((0.3 if symbols else 0.45) if symbols or explanation else 0.7)
    card = Box(body.x, body.y, body.w, formula_h)
    ctx.card(card)
    ctx.formula(
        card.shrink(0.03 / ctx.aspect, 0.03),
        slide["formula"],
        max_pt=40,
        min_pt=typo.FLOOR,
        color=style.card_text,
    )
    top = card.bottom + 0.02
    if explanation:
        box = Box(body.x, top, body.w, min(0.1, (body.bottom - top) * 0.35 if symbols else 0.2))
        ctx.card(box)  # fon rasmi ustida ham o'qilsin
        ctx.text(
            box.shrink(0.02 / ctx.aspect, 0.008),
            explanation,
            max_pt=typo.BODY_MAX,
            min_pt=typo.FLOOR,
            color=style.card_text,
            align="center",
            anchor="middle",
        )
        top = box.bottom + 0.015
    if not symbols:
        return
    rest = Box(body.x, top, body.w, body.bottom - top)
    cols = 1
    count_rows = -(-len(symbols) // cols)
    gap = 0.012
    row_h = min((rest.h - gap * (count_rows - 1)) / count_rows, 0.12)
    block = count_rows * row_h + (count_rows - 1) * gap
    cells = ctx.grid(Box(rest.x, rest.y + centered_offset(rest.h, block, 0.1), rest.w, block),
                     len(symbols), cols, gap=gap)  # fmt: skip
    sym_w = [cell.w * 0.3 for cell in cells]
    meanings = [Box(c.x + w + 0.015 / ctx.aspect, c.y, c.w - w - 0.03 / ctx.aspect, c.h)
                for c, w in zip(cells, sym_w, strict=True)]  # fmt: skip
    size = ctx.fit_pt([(m, s["meaning"]) for m, s in zip(meanings, symbols, strict=True)],
                      max_pt=typo.BODY_MAX, min_pt=typo.FLOOR)  # fmt: skip
    for symbol, cell, width, meaning in zip(symbols, cells, sym_w, meanings, strict=True):
        ctx.card(cell)
        ctx.formula(Box(cell.x + 0.01 / ctx.aspect, cell.y + 0.008, width - 0.01 / ctx.aspect,
                        cell.h - 0.016), symbol["symbol"], max_pt=typo.BODY_MAX, min_pt=typo.FLOOR,
                    color=style.accent_text() if style.tone == "dark" else style.card_text,
                    align="right")  # fmt: skip
        ctx.text(meaning, "— " + symbol["meaning"], max_pt=size, min_pt=size,
                 color=style.card_text, anchor="middle")  # fmt: skip
