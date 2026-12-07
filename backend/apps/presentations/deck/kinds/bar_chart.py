"""Ustunli diagramma (PowerPoint chart): 2–10 toifa, 1–3 qator."""

from typing import Literal

from ..canvas import Canvas
from ._charts import CategorySchema, category_chart

NAME = "bar_chart"
BACKGROUND = "content"


class Schema(CategorySchema):
    type: Literal["bar_chart"]


SAMPLE = {
    "type": "bar_chart",
    "title": "Safarlar davomiyligi",
    "unit": "oy",
    "categories": ["Diash", "Kolumb", "Vasko da Gama", "Magellan"],
    "series": [{"name": "Davomiyligi", "values": [16, 7, 26, 36]}],
}


def render(ctx: Canvas, slide: dict) -> None:
    category_chart(ctx, ctx.heading(slide["title"]), slide, "bar")
