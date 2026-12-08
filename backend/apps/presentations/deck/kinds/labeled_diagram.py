"""Belgilangan rasm: rasm ustida raqamli belgilar (x, y — rasmga nisbatan foizda), yonida
izohlar. Rasm yuklanmagan bo'lsa — rasm o'rni tavsif bilan va izohlar ro'yxati."""

from typing import Annotated, Literal

from pydantic import Field, FiniteFloat

from .. import typography as typo
from ..canvas import Canvas
from ..geometry import Box
from . import Heading, Strict, text
from ._parts import ImageRef, badge, numbered_rows, placeholder

NAME = "labeled_diagram"
BACKGROUND = "content"

Percent = Annotated[FiniteFloat, Field(ge=0, le=100)]


class Label(Strict):
    x: Percent
    y: Percent
    text: text(32)


class Schema(Strict):
    type: Literal["labeled_diagram"]
    title: Heading
    image: ImageRef
    labels: Annotated[list[Label], Field(min_length=2, max_length=6)]


SAMPLE = {
    "type": "labeled_diagram",
    "title": "Karavella qismlari",
    "image": {"description": "Karavella kemasining yon tomondan chizmasi", "asset_id": None},
    "labels": [
        {"x": 30, "y": 25, "text": "Uchburchak yelkan"},
        {"x": 55, "y": 20, "text": "Asosiy machta"},
        {"x": 85, "y": 60, "text": "Rul"},
        {"x": 45, "y": 75, "text": "Kema tanasi"},
    ],
}


def render(ctx: Canvas, slide: dict) -> None:
    body = ctx.heading(slide["title"])
    gap = 0.03 / ctx.aspect
    image_box = Box(body.x, body.y, body.w * 0.55, body.h)
    legend = Box(image_box.right + gap, body.y, body.right - image_box.right - gap, body.h)
    labels = slide["labels"]
    data = ctx.image_data(slide["image"])
    shape = None
    if data is not None:
        try:
            shape = ctx.picture(image_box, data, fit="contain")
        except Exception:  # noqa: BLE001
            shape = None
    if shape is None:
        placeholder(ctx, image_box, slide["image"])
    else:
        placed = Box(shape.left / ctx.width, shape.top / ctx.height, shape.width / ctx.width,
                     shape.height / ctx.height)  # fmt: skip
        size = 0.05
        for index, label in enumerate(labels, start=1):
            x = placed.x + placed.w * label["x"] / 100
            y = placed.y + placed.h * label["y"] / 100
            box = Box(x - size / ctx.aspect / 2, y - size / 2, size / ctx.aspect, size)
            badge(ctx, box, str(index))
    numbered_rows(
        ctx, legend, [label["text"] for label in labels], max_pt=typo.BODY_MAX, max_row=0.12
    )
