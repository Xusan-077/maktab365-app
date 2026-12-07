"""Afzalliklar va kamchiliklar: ikki ustun, «+» va «−» belgilari bilan."""

from typing import Annotated, Literal

from pydantic import Field

from ..canvas import Canvas
from . import Heading, Strict, text
from ._parts import list_row

NAME = "pros_cons"
BACKGROUND = "content"
PROS, CONS = "Afzalliklari", "Kamchiliklari"


class Schema(Strict):
    type: Literal["pros_cons"]
    title: Heading
    pros_title: text(30) | None = None
    pros: Annotated[list[text(90)], Field(min_length=1, max_length=5)]
    cons_title: text(30) | None = None
    cons: Annotated[list[text(90)], Field(min_length=1, max_length=5)]


SAMPLE = {
    "type": "pros_cons",
    "title": "Kashfiyotlarning ikki tomoni",
    "pros": ["Savdo kengaydi", "Yangi ekinlar tarqaldi", "Bilim va xaritalar boyidi"],
    "cons": ["Mahalliy xalqlar qul qilindi", "Kasalliklar tarqaldi", "Madaniyatlar yo'qoldi"],
}


def render(ctx: Canvas, slide: dict) -> None:
    body = ctx.heading(slide["title"])
    style = ctx.style
    boxes = ctx.row(body, 2, gap=0.035)
    sides = [
        (slide.get("pros_title") or PROS, slide["pros"], style.accent, "+"),
        (slide.get("cons_title") or CONS, slide["cons"], style.accent2, "\u2212"),
    ]
    list_row(
        ctx, boxes, [{"title": t, "items": i, "color": c, "bullet": m} for t, i, c, m in sides]
    )
