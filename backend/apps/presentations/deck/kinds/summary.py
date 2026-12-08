"""Xulosa: 1–6 band, har biri raqamli qatorda. Sarlavha ixtiyoriy («Xulosa»)."""

from typing import Annotated, Literal

from pydantic import Field

from .. import typography as typo
from ..canvas import Canvas
from ..geometry import Box
from . import Heading, Strict, text

NAME = "summary"
BACKGROUND = "content"
DEFAULT_TITLE = "Xulosa"


class Schema(Strict):
    type: Literal["summary"]
    title: Heading | None = None
    items: Annotated[list[text(100)], Field(min_length=1, max_length=6)]


SAMPLE = {
    "type": "summary",
    "items": [
        "Dengiz yo'llari Yevropa va Osiyoni bog'ladi",
        "Yangi materiklar dunyo xaritasiga kirdi",
        "Jahon savdosi va mustamlakachilik boshlandi",
    ],
}


def _parts(ctx: Canvas, box: Box) -> tuple[Box, Box]:
    pad_y = min(0.02, box.h * 0.12)
    inner = box.shrink(0.025 / ctx.aspect, pad_y)
    badge = ctx.square(inner, min(inner.h, 0.065))
    gap_x = 0.02 / ctx.aspect
    text = Box(badge.right + gap_x, box.y + 0.006, inner.right - badge.right - gap_x, box.h - 0.012)
    return badge, text


def render(ctx: Canvas, slide: dict) -> None:
    body = ctx.heading(slide.get("title") or DEFAULT_TITLE)
    style = ctx.style
    items = slide["items"]
    gap = 0.022
    height = min((body.h - gap * (len(items) - 1)) / len(items), 0.16)
    boxes = [Box(body.x, body.y + i * (height + gap), body.w, height) for i in range(len(items))]
    parts = [_parts(ctx, box) for box in boxes]
    size = ctx.fit_pt(
        [(p[1], item) for p, item in zip(parts, items, strict=True)],
        max_pt=typo.BODY_MAX,
        min_pt=typo.FLOOR,
    )
    for number, (item, box, (badge, text_box)) in enumerate(
        zip(items, boxes, parts, strict=True), start=1
    ):
        ctx.card(box)
        ctx.circle(badge, style.accent)
        ctx.text(
            badge,
            str(number),
            max_pt=typo.BODY_MAX,
            min_pt=typo.FLOOR,
            bold=True,
            color=style.on_accent,
            decor=True,
            align="center",
            anchor="middle",
        )
        ctx.text(text_box, item, max_pt=size, min_pt=size, color=style.card_text, anchor="middle")
