"""Titul: mavzu nomi va (ixtiyoriy) qisqa izoh. Titul foni ishlatiladi."""

from typing import Literal

from .. import typography as typo
from ..canvas import Canvas
from ..geometry import Box
from . import Heading, Strict, text

NAME = "title"
BACKGROUND = "title"


class Schema(Strict):
    type: Literal["title"]
    title: Heading
    subtitle: text(120) | None = None


SAMPLE = {
    "type": "title",
    "title": "Buyuk geografik kashfiyotlar",
    "subtitle": "Jahon tarixi, 8-sinf. Yangi dunyo va dengiz yo'llarining ochilishi",
}


def render(ctx: Canvas, slide: dict) -> None:
    area = ctx.area
    subtitle = slide.get("subtitle")
    title_box = area.inner(0, 0.05, 1, 0.55 if subtitle else 0.9)
    ctx.text(
        title_box,
        slide["title"],
        max_pt=typo.COVER_TITLE,
        min_pt=typo.SLIDE_TITLE_MIN,
        heading=True,
        align="center",
        anchor="bottom" if subtitle else "middle",
    )
    if subtitle:
        bar_w = min(0.12, area.w * 0.3)
        ctx.rect(
            Box(area.x + (area.w - bar_w) / 2, title_box.bottom + 0.02, bar_w, 0.009),
            ctx.style.accent_text(),
        )
        ctx.text(
            area.inner(0.04, 0.68, 0.92, 0.32),
            subtitle,
            max_pt=typo.COVER_SUBTITLE,
            min_pt=typo.FLOOR,
            color=ctx.style.text,
            align="center",
        )
