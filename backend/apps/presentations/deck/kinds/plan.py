"""Dars rejasi: 1–8 band, raqamli qatorlarda (eski `plan` JSON'i ham mos)."""

from typing import Annotated, Literal

from pydantic import Field

from ..canvas import Canvas
from . import Heading, Strict, text
from ._parts import numbered_rows

NAME = "plan"
BACKGROUND = "content"
DEFAULT_TITLE = "Dars rejasi"


class Schema(Strict):
    type: Literal["plan"]
    title: Heading | None = None
    items: Annotated[list[text(120)], Field(min_length=1, max_length=8)]


SAMPLE = {
    "type": "plan",
    "title": "Dars rejasi",
    "items": [
        "Kashfiyotlar sabablari",
        "Buyuk dengizchilar va ularning safarlari",
        "Kashfiyotlarning natijalari",
        "Mustahkamlash: savol-javob",
    ],
}


def render(ctx: Canvas, slide: dict) -> None:
    body = ctx.heading(slide.get("title") or DEFAULT_TITLE)
    items = slide["items"]
    if len(items) <= 4 or ctx.width_in(body) < 7:
        numbered_rows(ctx, body, items, max_pt=22, max_row=0.12)
        return
    # 5–8 band: ikki ustun, raqamlash davom etadi.
    half = (len(items) + 1) // 2
    for box, part, start in zip(ctx.row(body, 2, gap=0.03), (items[:half], items[half:]),
                                (0, half), strict=True):  # fmt: skip
        numbered_rows(ctx, box, part, labels=[str(start + i + 1) for i in range(len(part))],
                      max_pt=22, max_row=0.12)  # fmt: skip
