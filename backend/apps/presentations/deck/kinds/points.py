"""Sarlavha va 1–8 band (eski `points` JSON'i yangi shablonda ham ishlaydi)."""

from typing import Annotated, Literal

from pydantic import Field

from .. import typography as typo
from ..canvas import Canvas
from . import Heading, Strict, text
from ._parts import list_row

NAME = "points"
BACKGROUND = "content"


class Schema(Strict):
    type: Literal["points"]
    title: Heading
    items: Annotated[list[text(120)], Field(min_length=1, max_length=8)]


SAMPLE = {
    "type": "points",
    "title": "Kolumb safari",
    "items": [
        "Uchta kema: «Santa-Mariya», «Pinta» va «Ninya»",
        "1492-yil 3-avgustda Palos portidan chiqdi",
        "70 kundan keyin Bagama orollariga yetdi",
    ],
}


def render(ctx: Canvas, slide: dict) -> None:
    body = ctx.heading(slide["title"])
    items = slide["items"]
    if len(items) > 4 and ctx.width_in(body) > 7:
        half = (len(items) + 1) // 2
        halves = [{"items": items[:half]}, {"items": items[half:]}]
        list_row(ctx, ctx.row(body, 2, gap=0.03), halves, max_pt=typo.BODY_MAX)
    else:
        list_row(ctx, [body], [{"items": items}], max_pt=typo.BODY_MAX)
