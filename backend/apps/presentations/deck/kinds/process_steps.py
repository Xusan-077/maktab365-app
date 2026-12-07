"""Jarayon bosqichlari (2–5): raqamli kartalar, orasida strelkalar."""

from typing import Annotated, Literal

from pydantic import Field

from ..canvas import Canvas
from . import Heading, Strict, text
from ._parts import arrows_between, cards, columns_for

NAME = "process_steps"
BACKGROUND = "content"


class Step(Strict):
    title: text(24)
    text: text(80)


class Schema(Strict):
    type: Literal["process_steps"]
    title: Heading
    steps: Annotated[list[Step], Field(min_length=2, max_length=5)]


SAMPLE = {
    "type": "process_steps",
    "title": "Ekspeditsiya qanday tayyorlangan",
    "steps": [
        {"title": "Homiy", "text": "Qirol yoki savdogarlardan mablag' olindi."},
        {"title": "Kemalar", "text": "Karavellalar qurildi va jihozlandi."},
        {"title": "Ekipaj", "text": "Dengizchilar va tarjimonlar yollandi."},
        {"title": "Safar", "text": "Xarita va kompas bilan yo'lga chiqildi."},
    ],
}


def render(ctx: Canvas, slide: dict) -> None:
    body = ctx.heading(slide["title"])
    steps = slide["steps"]
    cols = columns_for(ctx, body, len(steps), wide=1.8)
    cells = cards(ctx, body, steps, cols, gap=0.06 if cols == len(steps) else 0.025)
    arrows_between(ctx, cells)
