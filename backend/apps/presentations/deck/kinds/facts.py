"""Raqamlar (eski `facts` JSON'i): `statistics` bilan bir xil chiziladi."""

from typing import Annotated, Literal

from pydantic import Field

from ..canvas import Canvas
from . import Heading, Strict, text
from .statistics import draw

NAME = "facts"
BACKGROUND = "content"


class Stat(Strict):
    value: text(20)
    label: Heading


class Schema(Strict):
    type: Literal["facts"]
    title: Heading
    stats: Annotated[list[Stat], Field(min_length=1, max_length=4)]


SAMPLE = {
    "type": "facts",
    "title": "Raqamlarda",
    "stats": [{"value": "1492", "label": "Amerika kashfiyoti"},
              {"value": "3 yil", "label": "Magellan safari"}],
}  # fmt: skip


def render(ctx: Canvas, slide: dict) -> None:
    draw(ctx, slide["title"], slide["stats"])
