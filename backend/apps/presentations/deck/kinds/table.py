"""Jadval (PowerPoint'ning o'z jadvali): 2–5 ustun, 1–6 qator. Eski `table` bilan mos."""

from typing import Annotated, Literal

from pydantic import Field, field_validator

from ..canvas import Canvas
from . import Heading, Strict, text
from ._parts import length_mismatch
from ._parts import table as draw_table

NAME = "table"
BACKGROUND = "content"


class Schema(Strict):
    type: Literal["table"]
    title: Heading
    columns: Annotated[list[text(40)], Field(min_length=2, max_length=5)]
    rows: Annotated[
        list[Annotated[list[text(40)], Field(min_length=2, max_length=5)]],
        Field(min_length=1, max_length=6),
    ]

    @field_validator("rows")
    @classmethod
    def _rows_match(cls, rows, info):
        columns = info.data.get("columns")
        if columns and any(len(row) != len(columns) for row in rows):
            raise length_mismatch()
        return rows


SAMPLE = {
    "type": "table",
    "title": "Buyuk sayohatchilar",
    "columns": ["Sayohatchi", "Yil", "Natija"],
    "rows": [
        ["Bartolomeu Diash", "1488", "Yaxshi Umid burni"],
        ["Xristofor Kolumb", "1492", "Amerika qirg'oqlari"],
        ["Vasko da Gama", "1498", "Hindistonga dengiz yo'li"],
        ["Fernan Magellan", "1519–1522", "Dunyo aylanib chiqildi"],
    ],
}


def render(ctx: Canvas, slide: dict) -> None:
    body = ctx.heading(slide["title"])
    draw_table(ctx, body, slide["columns"], slide["rows"])
