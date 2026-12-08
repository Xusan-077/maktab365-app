"""Raqamlar (1–4): katta qiymat, nomi va qisqa izoh. Eski `facts` ham shu bilan chiziladi."""

from typing import Annotated, Literal

from pydantic import Field

from .. import typography as typo
from ..canvas import Canvas
from ..geometry import Box, centered_offset
from . import Heading, Strict, optional_text, text
from ._parts import card_inner, columns_for

NAME = "statistics"
BACKGROUND = "content"


class Stat(Strict):
    value: text(12)
    label: text(60)
    text: optional_text(100) = None


class Schema(Strict):
    type: Literal["statistics"]
    title: Heading
    stats: Annotated[list[Stat], Field(min_length=1, max_length=4)]


SAMPLE = {
    "type": "statistics",
    "title": "Magellan ekspeditsiyasi raqamlarda",
    "stats": [
        {"value": "5", "label": "kema", "text": "Safarga chiqqan kemalar soni"},
        {"value": "270", "label": "dengizchi", "text": "Boshida ekipajda bo'lganlar"},
        {"value": "3", "label": "yil", "text": "Safar davomiyligi"},
        {"value": "18", "label": "qaytgan", "text": "Uyga qaytgan dengizchilar"},
    ],
}


def draw(ctx: Canvas, title: str, stats: list[dict]) -> None:
    body = ctx.heading(title)
    style = ctx.style
    cols = columns_for(ctx, body, len(stats), wide=2.0)
    rows = -(-len(stats) // cols)
    cells = ctx.grid(body, len(stats), cols, gap=0.025)
    inner = [card_inner(ctx, cell) for cell in cells]
    value_h = min(0.2, inner[0].h * 0.45)
    values = [(Box(b.x, b.y, b.w, value_h), s["value"]) for b, s in zip(inner, stats, strict=True)]
    value_pt = ctx.fit_pt(values, max_pt=typo.NUMBER, min_pt=typo.FLOOR, bold=True)
    # Raqam qutisi uning haqiqiy bo'yicha — kartaning tepasida bo'sh joy qolmaydi.
    value_h = min(value_h, max(ctx.height_of(b, v, value_pt, bold=True) for b, v in values))
    lines = [[s["label"], s["text"]] if s.get("text") else [s["label"]] for s in stats]
    rest = [b.below(b.y + value_h + 0.01) for b in inner]
    text_pt = ctx.fit_pt(
        list(zip(rest, lines, strict=True)), max_pt=typo.BODY_MAX, min_pt=typo.FLOOR
    )
    need = max(ctx.height_of(b, line, text_pt) for b, line in zip(rest, lines, strict=True))
    card_h = min(cells[0].h, cells[0].h - inner[0].h + value_h + 0.01 + need + 0.01)
    block = rows * card_h + (rows - 1) * 0.025
    top = body.y + centered_offset(body.h, block)
    cells = ctx.grid(Box(body.x, top, body.w, block), len(stats), cols, gap=0.025)
    for stat, line, cell in zip(stats, lines, cells, strict=True):
        ctx.card(cell)
        box = card_inner(ctx, cell)
        ctx.text(Box(box.x, box.y, box.w, value_h), stat["value"], max_pt=value_pt,
                 min_pt=value_pt, heading=True, color=ctx.card_accent(), align="center",
                 anchor="bottom")  # fmt: skip
        ctx.text(box.below(box.y + value_h + 0.01), line, max_pt=text_pt, min_pt=text_pt,
                 color=style.card_text, align="center")  # fmt: skip


def render(ctx: Canvas, slide: dict) -> None:
    draw(ctx, slide["title"], slide["stats"])
