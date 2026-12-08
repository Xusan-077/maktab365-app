"""Qiziqarli fakt: «Bilasizmi?» belgisi, katta matn, manba va rasm (ixtiyoriy)."""

from typing import Literal

from .. import typography as typo
from ..canvas import Canvas
from ..geometry import Box
from ..style import readable_on
from . import Heading, Strict, text
from ._parts import ImageRef, image_slot

NAME = "did_you_know"
BACKGROUND = "content"
DEFAULT_TITLE = "Bilasizmi?"


class Schema(Strict):
    type: Literal["did_you_know"]
    title: Heading | None = None
    text: text(260)
    source: text(80) | None = None
    image: ImageRef | None = None


SAMPLE = {
    "type": "did_you_know",
    "text": "Magellan ekspeditsiyasidagi 270 dengizchidan faqat 18 nafari uyga qaytgan, "
    "lekin ular olib kelgan ziravorlar safar xarajatini to'liq qoplagan.",
    "source": "Antonio Pigafetta kundaligi",
    "image": {"description": "«Viktoriya» kemasi rasmi", "asset_id": None},
}


def render(ctx: Canvas, slide: dict) -> None:
    body = ctx.heading(slide.get("title") or DEFAULT_TITLE)
    style = ctx.style
    gap = 0.03 / ctx.aspect
    image_w = body.w * 0.38
    area = body
    image = slide.get("image")
    if image and image_slot(ctx, Box(body.right - image_w, body.y, image_w, body.h), image):
        area = Box(body.x, body.y, body.w - image_w - gap, body.h)
    ctx.card(area)
    mark = 0.11
    mark_box = Box(area.x + 0.03 / ctx.aspect, area.y + 0.035, mark / ctx.aspect, mark)
    ctx.circle(mark_box, style.accent)
    ctx.text(mark_box, "!", max_pt=40, min_pt=20, heading=True, color=readable_on(style.accent),
             align="center", anchor="middle")  # fmt: skip
    source = slide.get("source")
    left = mark_box.right + 0.025 / ctx.aspect
    inner = Box(left, area.y + 0.035, area.right - left - 0.03 / ctx.aspect,
                area.h - 0.07 - (0.08 if source else 0))  # fmt: skip
    ctx.text(
        inner, slide["text"], max_pt=30, min_pt=typo.FLOOR, color=style.card_text, anchor="middle"
    )
    if source:
        ctx.text(Box(inner.x, inner.bottom + 0.005, inner.w, 0.07), "Manba: " + source,
                 max_pt=typo.FLOOR, min_pt=typo.FLOOR, color=style.card_text, align="right",
                 anchor="middle")  # fmt: skip
