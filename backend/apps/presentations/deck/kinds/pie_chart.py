"""Doiraviy diagramma (PowerPoint chart): 2–6 qism, ulushlar foizda chiqadi."""

from typing import Annotated, Literal

from pydantic import Field, FiniteFloat

from ..canvas import Canvas
from . import Heading, Strict, text
from ._charts import pie_chart

NAME = "pie_chart"
BACKGROUND = "content"


class Part(Strict):
    label: text(30)
    value: Annotated[FiniteFloat, Field(gt=0, le=1e12)]


class Schema(Strict):
    type: Literal["pie_chart"]
    title: Heading
    items: Annotated[list[Part], Field(min_length=2, max_length=6)]


SAMPLE = {
    "type": "pie_chart",
    "title": "XVI asrda Amerikadagi mustamlakalar",
    "items": [
        {"label": "Ispaniya", "value": 60},
        {"label": "Portugaliya", "value": 25},
        {"label": "Fransiya", "value": 10},
        {"label": "Angliya", "value": 5},
    ],
}


def render(ctx: Canvas, slide: dict) -> None:
    pie_chart(ctx, ctx.heading(slide["title"]), slide["items"])
