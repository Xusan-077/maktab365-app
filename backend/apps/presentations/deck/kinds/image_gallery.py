"""Rasmlar to'plami (2–4): har biri kesilib bir xil o'lchamda, ostida izoh (ixtiyoriy)."""

from typing import Annotated, Literal

from pydantic import Field

from .. import typography as typo
from ..canvas import Canvas
from ..geometry import Box
from . import Heading, Strict, text
from ._parts import ImageRef, image_slot, placeholder

NAME = "image_gallery"
BACKGROUND = "content"


class Picture(Strict):
    image: ImageRef
    caption: text(40) | None = None


class Schema(Strict):
    type: Literal["image_gallery"]
    title: Heading
    images: Annotated[list[Picture], Field(min_length=2, max_length=4)]


SAMPLE = {
    "type": "image_gallery",
    "title": "Davr xaritalari",
    "images": [
        {"image": {"description": "Ptolemey xaritasi (II asr)", "asset_id": None},
         "caption": "Ptolemey xaritasi"},
        {"image": {"description": "Valdzemyuller xaritasi (1507)", "asset_id": None},
         "caption": "Birinchi «Amerika» nomi"},
        {"image": {"description": "Merkator xaritasi (1569)", "asset_id": None},
         "caption": "Merkator proyeksiyasi"},
    ],
}  # fmt: skip


def render(ctx: Canvas, slide: dict) -> None:
    body = ctx.heading(slide["title"])
    pictures = slide["images"]
    count = len(pictures)
    ratio = ctx.width_in(body) / max(ctx.height_in(body), 0.01)
    cols = count if ratio >= 0.7 * count or count <= 2 else 2
    outer = ctx.grid(body, count, cols, gap=0.03)
    # Har rasm kartada (izoh fon rasmi ustida ham o'qiladi), ichida kichik chekka.
    for cell in outer:
        ctx.card(cell, radius=0.04)
    cells = [c.shrink(0.012 / ctx.aspect, 0.012) for c in outer]
    has_caption = any(p.get("caption") for p in pictures)
    caption_h = min(0.1, cells[0].h * 0.25) if has_caption else 0
    caption_boxes = [Box(c.x, c.bottom - caption_h, c.w, caption_h) for c in cells]
    captioned = [
        (b, p["caption"]) for b, p in zip(caption_boxes, pictures, strict=True) if p.get("caption")
    ]
    size = ctx.fit_pt(captioned, max_pt=typo.BODY_MAX, min_pt=typo.FLOOR) if captioned else 0
    for picture, cell, caption in zip(pictures, cells, caption_boxes, strict=True):
        frame = Box(cell.x, cell.y, cell.w, cell.h - caption_h - (0.01 if caption_h else 0))
        if not image_slot(ctx, frame, picture["image"]):
            placeholder(ctx, frame, picture["image"])
        if picture.get("caption"):
            ctx.text(caption, picture["caption"], max_pt=size, min_pt=size,
                     color=ctx.style.card_text, align="center", anchor="middle")  # fmt: skip
