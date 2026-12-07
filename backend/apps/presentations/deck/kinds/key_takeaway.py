"""Asosiy fikr: bitta muhim jumla katta, rangli kartada."""

from typing import Literal

from ..canvas import Canvas
from ..geometry import Box
from ..style import readable_on
from . import Heading, Strict, text

NAME = "key_takeaway"
BACKGROUND = "content"
DEFAULT_TITLE = "Asosiy fikr"


class Schema(Strict):
    type: Literal["key_takeaway"]
    title: Heading | None = None
    text: text(200)


SAMPLE = {
    "type": "key_takeaway",
    "title": "Eng muhim xulosa",
    "text": "Buyuk geografik kashfiyotlar dunyo xalqlarini birinchi marta bitta savdo tizimiga "
    "bog'ladi.",
}


def render(ctx: Canvas, slide: dict) -> None:
    body = ctx.heading(slide.get("title") or DEFAULT_TITLE)
    color = ctx.style.accent
    inner_w = body.w * 0.9
    probe = Box(0, 0, inner_w - 0.12 / ctx.aspect, body.h * 0.8)
    size = ctx.fit_pt([(probe, slide["text"])], max_pt=40, min_pt=20, bold=True)
    need = ctx.height_of(probe, slide["text"], size, bold=True) + 0.12
    card_h = min(body.h, max(need, 0.28))
    card = Box(body.x + (body.w - inner_w) / 2, body.y + (body.h - card_h) / 2, inner_w, card_h)
    ctx.card(card, color)
    ctx.text(
        card.shrink(0.06 / ctx.aspect, 0.05), slide["text"], max_pt=size, min_pt=size,
        bold=True, heading=True, color=readable_on(color), align="center", anchor="middle",
    )  # fmt: skip
