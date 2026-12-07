"""Chiziqli diagramma (PowerPoint chart): 2–10 nuqta, 1–3 chiziq."""

from typing import Literal

from ..canvas import Canvas
from ._charts import CategorySchema, category_chart

NAME = "line_chart"
BACKGROUND = "content"


class Schema(CategorySchema):
    type: Literal["line_chart"]


SAMPLE = {
    "type": "line_chart",
    "title": "Sevilyaga keltirilgan kumush",
    "unit": "tonna",
    "categories": ["1520", "1540", "1560", "1580", "1600"],
    "series": [{"name": "Kumush", "values": [2, 18, 95, 190, 270]}],
}


def render(ctx: Canvas, slide: dict) -> None:
    category_chart(ctx, ctx.heading(slide["title"]), slide, "line")
