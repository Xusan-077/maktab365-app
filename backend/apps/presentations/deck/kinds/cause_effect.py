"""Sabab → (voqea) → oqibat: chapda sabablar, markazda strelka va voqea, o'ngda oqibatlar."""

from typing import Annotated, Literal

from pydantic import Field

from .. import typography as typo
from ..canvas import Canvas
from ..geometry import Box
from ..style import readable_on
from . import Heading, Strict, text
from ._parts import list_row

NAME = "cause_effect"
BACKGROUND = "content"
CAUSES, EFFECTS = "Sabablar", "Oqibatlar"


class Schema(Strict):
    type: Literal["cause_effect"]
    title: Heading
    causes: Annotated[list[text(70)], Field(min_length=1, max_length=4)]
    event: text(60) | None = None
    effects: Annotated[list[text(70)], Field(min_length=1, max_length=4)]


SAMPLE = {
    "type": "cause_effect",
    "title": "Nega yangi yo'l qidirildi?",
    "causes": ["Usmonlilar savdo yo'llarini yopdi", "Ziravorlar juda qimmatlashdi"],
    "event": "Dengiz yo'llari qidiruvi",
    "effects": ["Afrika aylanib o'tildi", "Amerika kashf etildi", "Jahon savdosi kengaydi"],
}


def render(ctx: Canvas, slide: dict) -> None:
    body = ctx.heading(slide["title"])
    style = ctx.style
    gap = 0.02 / ctx.aspect
    middle_w = body.w * (0.24 if slide.get("event") else 0.1)
    side_w = (body.w - middle_w - 2 * gap) / 2
    left = Box(body.x, body.y, side_w, body.h)
    middle = Box(left.right + gap, body.y, middle_w, body.h)
    right = Box(middle.right + gap, body.y, side_w, body.h)
    list_row(ctx, [left, right], [
        {"items": slide["causes"], "title": CAUSES, "color": style.accent},
        {"items": slide["effects"], "title": EFFECTS, "color": style.accent2},
    ])  # fmt: skip
    arrow_h = 0.07
    if slide.get("event"):
        event_h = min(0.3, body.h * 0.5)
        event = Box(middle.x, middle.y + (middle.h - event_h) / 2, middle.w, event_h)
        ctx.card(event, style.accent)
        ctx.text(
            event.shrink(0.015 / ctx.aspect, 0.02),
            slide["event"],
            max_pt=typo.BODY_MAX,
            min_pt=typo.FLOOR,
            heading=True,
            color=readable_on(style.accent),
            align="center",
            anchor="middle",
        )
        arrow_w = gap * 0.9
        for x in (left.right + gap * 0.05, event.right + gap * 0.05):
            ctx.arrow(Box(x, event.y + event.h / 2 - arrow_h / 4, arrow_w, arrow_h / 2),
                      style.accent)  # fmt: skip
    else:
        ctx.arrow(Box(middle.x, middle.y + middle.h / 2 - arrow_h / 2, middle.w, arrow_h),
                  style.accent)  # fmt: skip
