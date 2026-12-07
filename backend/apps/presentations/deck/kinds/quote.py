"""Iqtibos: katta matn, muallif va manba (ixtiyoriy)."""

from typing import Literal

from ..canvas import Canvas
from ..geometry import Box
from . import Strict, text

NAME = "quote"
BACKGROUND = "content"


class Schema(Strict):
    type: Literal["quote"]
    text: text(240)
    author: text(60) | None = None
    source: text(80) | None = None


SAMPLE = {
    "type": "quote",
    "text": "Dengiz hammani birlashtiradi: kim uni bilsa, dunyoni biladi.",
    "author": "Genrix Dengizchi",
    "source": "Portugaliya shahzodasi, XV asr",
}


def render(ctx: Canvas, slide: dict) -> None:
    area, style = ctx.area, ctx.style
    card = area.shrink(area.w * 0.04, area.h * 0.08)
    ctx.card(card)
    mark = Box(card.x + 0.03 / ctx.aspect, card.y + 0.02, 0.12 / ctx.aspect, 0.16)
    ctx.text(mark, "\u201c", max_pt=96, min_pt=60, heading=True, color=style.accent)
    who = [part for part in (slide.get("author"), slide.get("source")) if part]
    inner = card.shrink(0.09 / ctx.aspect, 0.1)
    text_box = Box(inner.x, inner.y, inner.w, inner.h * (0.72 if who else 1))
    ctx.text(
        text_box, slide["text"], max_pt=34, min_pt=18, heading=True, color=style.card_text,
        anchor="middle",
    )  # fmt: skip
    if who:
        lines = [f"— {who[0]}", *who[1:]]
        ctx.text(
            Box(inner.x, text_box.bottom + 0.01, inner.w, inner.bottom - text_box.bottom - 0.01),
            lines, max_pt=20, min_pt=12, color=style.card_muted, align="right",
        )  # fmt: skip
