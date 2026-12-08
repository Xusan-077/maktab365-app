"""Rasm va matn: rasm bir tomonda (kesiladi, cho'zilmaydi), matn ikkinchisida. Rasm
yuklanmagan bo'lsa matn butun enni egallaydi."""

from typing import Literal

from .. import typography as typo
from ..canvas import Canvas
from ..geometry import Box
from . import Heading, Strict, text
from ._parts import ImageRef, image_slot

NAME = "image_text"
BACKGROUND = "content"


class Schema(Strict):
    type: Literal["image_text"]
    title: Heading
    text: text(400)
    image: ImageRef
    image_side: Literal["left", "right"] = "right"


SAMPLE = {
    "type": "image_text",
    "title": "Karavella kemasi",
    "text": (
        "Karavella — XV asrda portugallar yaratgan yengil yelkanli kema. Uchburchak yelkanlari "
        "tufayli u shamolga qarshi ham suza olardi. Kolumb va Diash aynan shunday kemalarda "
        "uzoq safarlarga chiqqan."
    ),
    "image": {"description": "Karavella kemasining rasmi yoki chizmasi", "asset_id": None},
    "image_side": "right",
}


def render(ctx: Canvas, slide: dict) -> None:
    body = ctx.heading(slide["title"])
    gap = 0.03 / ctx.aspect
    image_w = body.w * 0.42
    right = slide.get("image_side", "right") == "right"
    image_box = Box(body.right - image_w if right else body.x, body.y, image_w, body.h)
    text_area = body
    if image_slot(ctx, image_box, slide["image"]):
        text_area = Box(body.x if right else image_box.right + gap, body.y, body.w - image_w - gap,
                        body.h)  # fmt: skip
    ctx.card(text_area)
    ctx.text(
        text_area.shrink(0.03 / ctx.aspect, 0.035),
        slide["text"],
        max_pt=28,
        min_pt=typo.FLOOR,
        color=ctx.style.card_text,
        anchor="middle",
    )
