"""Dars rejasi: 1–8 band, raqamli qatorlarda (eski `plan` JSON'i ham mos)."""

from typing import Annotated, Literal

from pydantic import Field

from .. import typography as typo
from ..canvas import Canvas
from . import Heading, Strict, text
from ._parts import numbered_rows, numbered_size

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
        numbered_rows(ctx, body, items, max_pt=typo.BODY_MAX, max_row=0.12)
        return
    # 5–8 band: ikki ustun — qatorlar bir xil bo'yda, shrift umumiy, raqamlash davom etadi.
    half = (len(items) + 1) // 2
    columns = ctx.row(body, 2, gap=0.03)
    parts = (items[:half], items[half:])
    size = min(
        numbered_size(ctx, box, part, slots=half, max_pt=typo.BODY_MAX, max_row=0.12)
        for box, part in zip(columns, parts, strict=True)
    )
    for box, part, start in zip(columns, parts, (0, half), strict=True):
        numbered_rows(
            ctx, box, part, labels=[str(start + i + 1) for i in range(len(part))],
            max_row=0.12, slots=half, size=size,
        )  # fmt: skip
