"""Shaxs haqida: portret (ixtiyoriy), ism, yillar, kimligi va 1–5 fakt. Rasm bo'lmasa matn
butun enni egallaydi."""

from typing import Annotated, Literal

from pydantic import Field

from .. import typography as typo
from ..canvas import Canvas
from ..geometry import Box
from . import Strict, text
from ._parts import ImageRef, image_slot, list_row

NAME = "person_profile"
BACKGROUND = "content"


class Schema(Strict):
    type: Literal["person_profile"]
    name: text(60)
    years: text(30) | None = None
    role: text(80) | None = None
    image: ImageRef | None = None
    facts: Annotated[list[text(100)], Field(min_length=1, max_length=5)]


SAMPLE = {
    "type": "person_profile",
    "name": "Vasko da Gama",
    "years": "1469–1524",
    "role": "Portugal dengizchisi, Hindistonga dengiz yo'lini ochgan",
    "image": {"description": "Vasko da Gama portreti", "asset_id": None},
    "facts": [
        "1497-yilda Lissabondan to'rt kema bilan yo'lga chiqdi",
        "Afrikani aylanib, 1498-yilda Kalikutga yetdi",
        "Keyinchalik Hindiston noibi etib tayinlandi",
    ],
}


def render(ctx: Canvas, slide: dict) -> None:
    area, style = ctx.area, ctx.style
    gap = 0.035 / ctx.aspect
    portrait_w = min(area.w * 0.34, area.h * 0.9 / ctx.aspect * 0.8)
    portrait = Box(area.x, area.y + area.h * 0.05, portrait_w, area.h * 0.9)
    content = area
    if slide.get("image") and image_slot(ctx, portrait, slide["image"]):
        content = Box(portrait.right + gap, area.y, area.right - portrait.right - gap, area.h)
    name_h = content.h * 0.16
    ctx.text(Box(content.x, content.y, content.w, name_h), slide["name"], max_pt=40, min_pt=22,
             heading=True, anchor="bottom")  # fmt: skip
    top = content.y + name_h + 0.01
    meta = [part for part in (slide.get("years"), slide.get("role")) if part]
    if meta:
        meta_h = content.h * 0.15
        ctx.text(
            Box(content.x, top, content.w, meta_h),
            meta,
            max_pt=typo.BODY_MAX,
            min_pt=typo.FLOOR,
            color=style.accent_text(),
        )
        top += meta_h
    ctx.rect(Box(content.x, top + 0.01, min(0.09, content.w * 0.25), 0.008), style.accent)
    space = Box(content.x, top + 0.04, content.w, content.bottom - top - 0.04)
    list_row(ctx, [space], [{"items": slide["facts"]}], max_pt=typo.BODY_MAX)
