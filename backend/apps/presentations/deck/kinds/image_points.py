"""Rasm va band ro'yxati: rasm bir tomonda (kesiladi), 2–5 qisqa band ikkinchisida. Rasm
yuklanmagan bo'lsa ro'yxat butun enni egallaydi."""

from typing import Annotated, Literal

from pydantic import Field

from .. import typography as typo
from ..canvas import Canvas
from ..geometry import Box
from . import Heading, Strict, text
from ._parts import ImageRef, image_slot

NAME = "image_points"
BACKGROUND = "content"


class Schema(Strict):
    type: Literal["image_points"]
    title: Heading
    points: Annotated[list[text(100)], Field(min_length=2, max_length=5)]
    image: ImageRef
    image_side: Literal["left", "right"] = "left"


SAMPLE = {
    "type": "image_points",
    "title": "O'simlik hujayrasi",
    "points": [
        "Hujayra devori — hujayraga shakl beradi.",
        "Xloroplastlar — fotosintez joyi.",
        "Vakuola — hujayra shirasini saqlaydi.",
        "Yadro — irsiy ma'lumot markazi.",
    ],
    "image": {"description": "O'simlik hujayrasining tuzilishi (sxema)", "asset_id": None},
    "image_side": "left",
}


def render(ctx: Canvas, slide: dict) -> None:
    body = ctx.heading(slide["title"])
    gap = 0.03 / ctx.aspect
    image_w = body.w * 0.44
    left = slide.get("image_side", "left") == "left"
    image_box = Box(body.x if left else body.right - image_w, body.y, image_w, body.h)
    area = body
    if image_slot(ctx, image_box, slide["image"]):
        area = Box(
            image_box.right + gap if left else body.x, body.y, body.w - image_w - gap, body.h
        )
    ctx.card(area)
    ctx.text(
        area.shrink(0.03 / ctx.aspect, 0.035),
        slide["points"],
        max_pt=typo.BODY_MAX,
        min_pt=typo.FLOOR,
        color=ctx.style.card_text,
        bullet="•",
        anchor="middle",
    )
