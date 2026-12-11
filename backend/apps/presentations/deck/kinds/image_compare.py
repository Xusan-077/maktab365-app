"""Ikki rasm taqqoslanadi (masalan, hayvon va o'simlik hujayrasi): har birining nomi, rasmi va
1–2 farqli belgisi."""

from typing import Annotated, Literal

from pydantic import Field

from .. import typography as typo
from ..canvas import Canvas
from ..geometry import Box
from . import Heading, Strict, text
from ._parts import ImageRef, image_slot, placeholder

NAME = "image_compare"
BACKGROUND = "content"


class Side(Strict):
    label: text(30)
    image: ImageRef
    points: Annotated[list[text(45)], Field(min_length=1, max_length=2)]


class Schema(Strict):
    type: Literal["image_compare"]
    title: Heading
    left: Side
    right: Side


SAMPLE = {
    "type": "image_compare",
    "title": "Hayvon va o'simlik hujayrasi",
    "left": {
        "label": "Hayvon hujayrasi",
        "image": {"description": "Hayvon hujayrasi sxemasi", "asset_id": None},
        "points": ["Hujayra devori yo'q.", "Xloroplast yo'q."],
    },
    "right": {
        "label": "O'simlik hujayrasi",
        "image": {"description": "O'simlik hujayrasi sxemasi", "asset_id": None},
        "points": ["Qattiq hujayra devori bor.", "Xloroplastlar bor."],
    },
}


def render(ctx: Canvas, slide: dict) -> None:
    body = ctx.heading(slide["title"])
    sides = [slide["left"], slide["right"]]
    columns = ctx.row(body, 2, gap=0.04)
    label_h, image_h = 0.12, body.h * 0.34
    label_size = ctx.fit_pt(
        [(Box(c.x, c.y, c.w, label_h), s["label"]) for c, s in zip(columns, sides, strict=True)],
        max_pt=typo.CARD_TITLE,
        min_pt=typo.FLOOR,
    )
    list_size = ctx.fit_pt(
        [(Box(c.x, c.y + label_h + image_h, c.w, c.h - label_h - image_h), s["points"])
         for c, s in zip(columns, sides, strict=True)],
        max_pt=typo.BODY_MAX,
        min_pt=typo.FLOOR,
        bullet=True,
    )  # fmt: skip
    for column, side in zip(columns, sides, strict=True):
        label = Box(column.x, column.y, column.w, label_h)
        ctx.text(label, side["label"], max_pt=label_size, min_pt=label_size, heading=True,
                 color=ctx.style.heading_color, align="center", anchor="middle")  # fmt: skip
        frame = Box(column.x, label.bottom, column.w, image_h)
        if not image_slot(ctx, frame, side["image"]):
            placeholder(ctx, frame, side["image"])
        items = Box(column.x, frame.bottom + 0.015, column.w, column.bottom - frame.bottom - 0.015)
        ctx.text(items, side["points"], max_pt=list_size, min_pt=list_size,
                 color=ctx.style.card_text, bullet="•")  # fmt: skip
