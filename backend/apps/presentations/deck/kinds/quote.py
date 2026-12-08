"""Iqtibos: katta matn, muallif va manba (ixtiyoriy)."""

from typing import Literal

from .. import typography as typo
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
    full = area.shrink(area.w * 0.04, area.h * 0.08)
    pad_x, pad_y = 0.09 / ctx.aspect, 0.1
    who = [part for part in (slide.get("author"), slide.get("source")) if part]
    lines = [f"— {who[0]}", *who[1:]] if who else []
    inner = full.shrink(pad_x, pad_y)
    probe = Box(inner.x, inner.y, inner.w, inner.h * (0.72 if who else 1))
    size = ctx.fit_pt([(probe, slide["text"])], max_pt=34, min_pt=typo.FLOOR, bold=True)
    who_pt = ctx.fit_pt([(Box(inner.x, 0, inner.w, inner.h - probe.h), lines)],
                        max_pt=typo.BODY, min_pt=typo.FLOOR) if lines else 0  # fmt: skip
    # Karta matnga moslashadi (bo'sh joy qolmaydi), vertikal markazda.
    text_h = min(probe.h, ctx.height_of(probe, slide["text"], size, bold=True))
    who_h = ctx.height_of(inner, lines, who_pt) + 0.015 if lines else 0
    card_h = min(full.h, text_h + who_h + 2 * pad_y)
    card = Box(full.x, full.y + (full.h - card_h) / 2, full.w, card_h)
    ctx.card(card)
    mark = Box(card.x + 0.03 / ctx.aspect, card.y + 0.015, 0.12 / ctx.aspect, 0.16)
    ctx.text(mark, "“", max_pt=96, min_pt=60, heading=True, color=style.accent, decor=True)
    inner = card.shrink(pad_x, pad_y)
    text_box = Box(inner.x, inner.y, inner.w, text_h)
    ctx.text(
        text_box, slide["text"], max_pt=size, min_pt=size, heading=True, color=style.card_text,
        anchor="middle",
    )  # fmt: skip
    if lines:
        ctx.text(
            Box(inner.x, text_box.bottom + 0.015, inner.w, inner.bottom - text_box.bottom - 0.015),
            lines, max_pt=who_pt, min_pt=who_pt, color=style.card_text, align="right",
        )  # fmt: skip
