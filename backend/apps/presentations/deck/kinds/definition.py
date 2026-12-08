"""Atama va uning ta'rifi (eski `definition` bilan bir xil maydonlar)."""

from typing import Literal

from .. import typography as typo
from ..canvas import Canvas
from ..geometry import Box
from . import Heading, Strict, text

NAME = "definition"
BACKGROUND = "content"


class Schema(Strict):
    type: Literal["definition"]
    term: Heading
    text: text(300)


SAMPLE = {
    "type": "definition",
    "term": "Merkantilizm",
    "text": (
        "Davlat boyligi oltin va kumush zaxirasi bilan o'lchanadi, deb hisoblagan iqtisodiy "
        "siyosat. Unga ko'ra mamlakat ko'proq mahsulot sotishi va kamroq sotib olishi kerak."
    ),
}


def _text_box(ctx: Canvas, card: Box) -> tuple[Box, Box]:
    pad_x, pad_y = 0.03 / ctx.aspect, 0.045
    bar = Box(card.x + pad_x, card.y + pad_y, 0.012 / ctx.aspect, card.h - 2 * pad_y)
    inner = Box(bar.right + pad_x * 0.7, card.y + pad_y, card.right - bar.right - pad_x * 1.7,
                card.h - 2 * pad_y)  # fmt: skip
    return bar, inner


def render(ctx: Canvas, slide: dict) -> None:
    area = ctx.area
    term_box = area.inner(0, 0, 1, 0.24)
    ctx.text(
        term_box, slide["term"], max_pt=44, min_pt=24, heading=True, anchor="bottom",
        color=ctx.style.accent_text(),
    )  # fmt: skip
    space = area.below(term_box.bottom + 0.05)
    _bar, inner = _text_box(ctx, space)
    size = ctx.fit_pt([(inner, slide["text"])], max_pt=30, min_pt=typo.FLOOR)
    height = min(space.h, ctx.height_of(inner, slide["text"], size) + 2 * 0.045 + 0.02)
    card = Box(space.x, space.y, space.w, max(height, 0.2))
    ctx.card(card)
    bar, inner = _text_box(ctx, card)
    ctx.card(bar, ctx.style.accent, radius=0.5)
    ctx.text(
        inner, slide["text"], max_pt=size, min_pt=size, color=ctx.style.card_text,
        anchor="middle",
    )  # fmt: skip
