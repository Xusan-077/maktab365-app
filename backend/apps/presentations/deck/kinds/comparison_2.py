"""Ikki ustunli taqqoslash: har ustunda sarlavha va 1–5 band."""

from typing import Annotated, Literal

from pydantic import Field

from .. import typography as typo
from ..canvas import Canvas
from ..geometry import Box
from ..style import readable_on
from . import Heading, Strict, text

NAME = "comparison_2"
BACKGROUND = "content"


class Side(Strict):
    title: text(40)
    items: Annotated[list[text(90)], Field(min_length=1, max_length=5)]


class Schema(Strict):
    type: Literal["comparison_2"]
    title: Heading
    left: Side
    right: Side


SAMPLE = {
    "type": "comparison_2",
    "title": "Kolumb va Magellan",
    "left": {
        "title": "Xristofor Kolumb",
        "items": [
            "1492-yilda Ispaniyadan g'arbga suzdi",
            "Amerika qirg'oqlariga yetib bordi",
            "Hindistonga yetdim, deb o'yladi",
        ],
    },
    "right": {
        "title": "Fernan Magellan",
        "items": [
            "1519-yilda safarga chiqdi",
            "Tinch okeaniga nom berdi",
            "Ekspeditsiya dunyoni birinchi bo'lib aylanib chiqdi",
        ],
    },
}


def render(ctx: Canvas, slide: dict) -> None:
    body = ctx.heading(slide["title"])
    style = ctx.style
    columns = ctx.row(body, 2, gap=0.035)
    for side, box, color in zip(
        (slide["left"], slide["right"]), columns, (style.accent, style.accent2), strict=True
    ):
        header_h = min(0.12, box.h * 0.22)
        header = Box(box.x, box.y, box.w, header_h)
        ctx.card(header, color, radius=0.05)
        on_color = readable_on(color)
        ctx.text(
            header.shrink(0.015 / ctx.aspect, 0.01),
            side["title"],
            max_pt=typo.BODY_MAX,
            min_pt=typo.FLOOR,
            heading=True,
            color=on_color,
            align="center",
            anchor="middle",
        )
        card = box.below(header.bottom + 0.015)
        ctx.card(card)
        ctx.text(
            card.shrink(0.025 / ctx.aspect, 0.03),
            side["items"],
            max_pt=typo.BODY_MAX,
            min_pt=typo.FLOOR,
            color=style.card_text,
            bullet="•",
        )
