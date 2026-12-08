"""Katta rasm: xavfsiz hududni to'liq egallaydi (kesiladi), sarlavha va izoh — pastki kartada."""

from typing import Literal

from .. import typography as typo
from ..canvas import Canvas
from ..geometry import Box
from . import Strict, text
from ._parts import ImageRef, image_slot, placeholder

NAME = "full_image"
BACKGROUND = "content"


class Schema(Strict):
    type: Literal["full_image"]
    image: ImageRef
    title: text(60) | None = None
    caption: text(120) | None = None


SAMPLE = {
    "type": "full_image",
    "image": {"description": "Kolumbning Amerika qirg'og'iga tushishi (rasm)", "asset_id": None},
    "title": "1492-yil, 12-oktabr",
    "caption": "Kolumb kemalari Bagama orollariga yetib keldi.",
}


def render(ctx: Canvas, slide: dict) -> None:
    area = ctx.area
    if not image_slot(ctx, area, slide["image"]):
        placeholder(ctx, area, slide["image"])
    lines = [part for part in (slide.get("title"), slide.get("caption")) if part]
    if not lines:
        return
    band_h = min(0.2, area.h * 0.3)
    band = Box(area.x + area.w * 0.04, area.bottom - band_h - area.h * 0.04, area.w * 0.92, band_h)
    ctx.card(band)
    inner = band.shrink(0.025 / ctx.aspect, 0.02)
    if slide.get("title") and slide.get("caption"):
        ctx.text(
            Box(inner.x, inner.y, inner.w, inner.h * 0.45),
            slide["title"],
            max_pt=26,
            min_pt=typo.FLOOR,
            heading=True,
            color=ctx.style.card_text,
            anchor="bottom",
        )
        ctx.text(Box(inner.x, inner.y + inner.h * 0.5, inner.w, inner.h * 0.5), slide["caption"],
                 max_pt=typo.BODY_MAX, min_pt=typo.FLOOR, color=ctx.style.card_muted)  # fmt: skip
    else:
        ctx.text(
            inner,
            lines[0],
            max_pt=typo.BODY_MAX,
            min_pt=typo.FLOOR,
            heading=bool(slide.get("title")),
            color=ctx.style.card_text,
            anchor="middle",
        )
