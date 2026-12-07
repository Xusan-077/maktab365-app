"""Uch ustunli taqqoslash: har ustunda sarlavha va 1–4 band."""

from typing import Annotated, Literal

from pydantic import Field

from ..canvas import Canvas
from . import Heading, Strict, text
from ._parts import list_row

NAME = "comparison_3"
BACKGROUND = "content"


class Column(Strict):
    title: text(40)
    items: Annotated[list[text(60)], Field(min_length=1, max_length=4)]


class Schema(Strict):
    type: Literal["comparison_3"]
    title: Heading
    columns: Annotated[list[Column], Field(min_length=3, max_length=3)]


SAMPLE = {
    "type": "comparison_3",
    "title": "Uch buyuk dengizchi",
    "columns": [
        {"title": "Kolumb", "items": ["Ispaniya xizmatida", "1492-yil", "Amerika"]},
        {"title": "Vasko da Gama", "items": ["Portugaliya xizmatida", "1498-yil", "Hindiston"]},
        {"title": "Magellan", "items": ["Ispaniya xizmatida", "1519–1522", "Dunyo aylanasi"]},
    ],
}


def render(ctx: Canvas, slide: dict) -> None:
    body = ctx.heading(slide["title"])
    style = ctx.style
    columns = slide["columns"]
    wide = ctx.width_in(body) / max(ctx.height_in(body), 0.01) >= 1.5
    boxes = ctx.row(body, 3, gap=0.03) if wide else ctx.column(body, 3, gap=0.02)
    colors = [style.accent, style.accent2, style.accent]
    list_row(ctx, boxes, [{"items": col["items"], "title": col["title"], "color": color}
                          for col, color in zip(columns, colors, strict=True)])  # fmt: skip
