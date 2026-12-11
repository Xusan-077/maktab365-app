"""Rasmli qadamlar (tajriba, ish tartibi): 3–4 qadam, har biri raqam, rasm va qisqa izoh."""

from typing import Annotated, Literal

from pydantic import Field

from .. import typography as typo
from ..canvas import Canvas
from ..geometry import Box
from . import Heading, Strict, text
from ._parts import ImageRef, badge, image_slot, placeholder

NAME = "image_steps"
BACKGROUND = "content"


class Step(Strict):
    image: ImageRef
    text: text(80)


class Schema(Strict):
    type: Literal["image_steps"]
    title: Heading
    steps: Annotated[list[Step], Field(min_length=3, max_length=4)]


SAMPLE = {
    "type": "image_steps",
    "title": "Tajriba: suvning qaynashi",
    "steps": [
        {"image": {"description": "Kolbaga suv quyilmoqda", "asset_id": None},
         "text": "Kolbaga 100 ml suv quying."},
        {"image": {"description": "Kolba gorelka ustida", "asset_id": None},
         "text": "Gorelkada isiting."},
        {"image": {"description": "Termometr 100 °C ni ko'rsatmoqda", "asset_id": None},
         "text": "Termometr ko'rsatkichini yozing."},
    ],
}  # fmt: skip


def render(ctx: Canvas, slide: dict) -> None:
    body = ctx.heading(slide["title"])
    steps = slide["steps"]
    columns = ctx.row(body, len(steps), gap=0.025)
    mark = min(0.075, body.h * 0.14)
    image_h = body.h * 0.5
    text_top = mark + image_h + 0.02
    text_boxes = [Box(c.x, c.y + text_top, c.w, c.h - text_top) for c in columns]
    size = ctx.fit_pt(
        [(box, step["text"]) for box, step in zip(text_boxes, steps, strict=True)],
        max_pt=typo.BODY_MAX,
        min_pt=typo.FLOOR,
    )
    for index, (column, box, step) in enumerate(zip(columns, text_boxes, steps, strict=True)):
        badge(ctx, ctx.square(Box(column.x, column.y, column.w, mark), mark), str(index + 1))
        frame = Box(column.x, column.y + mark + 0.01, column.w, image_h)
        if not image_slot(ctx, frame, step["image"]):
            placeholder(ctx, frame, step["image"])
        ctx.text(box, step["text"], max_pt=size, min_pt=size, color=ctx.style.card_text)
