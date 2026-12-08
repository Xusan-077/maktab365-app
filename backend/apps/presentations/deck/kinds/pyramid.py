"""Piramida (2–5 pog'ona): tepadan pastga kengayadi; izoh bo'lsa — o'ng tomonda."""

from typing import Annotated, Literal

from pydantic import Field

from .. import typography as typo
from ..canvas import Canvas
from ..geometry import Box
from ..style import mix, readable_on
from . import Heading, Strict, optional_text, text

NAME = "pyramid"
BACKGROUND = "content"


class Level(Strict):
    title: text(40)
    text: optional_text(90) = None


class Schema(Strict):
    type: Literal["pyramid"]
    title: Heading
    levels: Annotated[list[Level], Field(min_length=2, max_length=5)]


SAMPLE = {
    "type": "pyramid",
    "title": "O'rta asr jamiyati",
    "levels": [
        {"title": "Qirol", "text": "Davlatning oliy hukmdori."},
        {"title": "Zodagonlar", "text": "Yer egalari va qo'shin boshliqlari."},
        {"title": "Ruhoniylar", "text": "Cherkov va ta'lim xizmatchilari."},
        {"title": "Dehqonlar", "text": "Aholining eng katta qismi, yerni ishlovchilar."},
    ],
}


def render(ctx: Canvas, slide: dict) -> None:
    body = ctx.heading(slide["title"])
    style = ctx.style
    levels = slide["levels"]
    count = len(levels)
    notes = any(level.get("text") for level in levels)
    shape_w = body.w * (0.48 if notes else 0.8)
    left = body.x if notes else body.x + (body.w - shape_w) / 2
    gap = 0.012
    height = min((body.h - gap * (count - 1)) / count, 0.16)
    top = body.y + (body.h - (count * height + (count - 1) * gap)) / 2
    boxes = []
    for index in range(count):
        share = 0.35 + 0.65 * (index + 1) / count
        width = shape_w * share
        boxes.append(Box(left + (shape_w - width) / 2, top + index * (height + gap), width, height))
    inner = [box.shrink(0.012 / ctx.aspect, 0.008) for box in boxes]
    size = ctx.fit_pt([(b, lv["title"]) for b, lv in zip(inner, levels, strict=True)],
                      max_pt=typo.BODY_MAX, min_pt=typo.FLOOR, bold=True)  # fmt: skip
    for index, (level, box, label) in enumerate(zip(levels, boxes, inner, strict=True)):
        color = mix(style.accent, style.accent2, index / max(count - 1, 1))
        ctx.card(box, color, radius=0.04)
        ctx.text(label, level["title"], max_pt=size, min_pt=size, heading=True,
                 color=readable_on(color), align="center", anchor="middle")  # fmt: skip
    if notes:
        x = left + shape_w + 0.03 / ctx.aspect
        # Izohlar kartada: fon rasmi ustida ham o'qiladi.
        note_boxes = [Box(x, box.y, body.right - x, box.h) for box in boxes]
        inner = [b.shrink(0.015 / ctx.aspect, 0.006) for b in note_boxes]
        texts = [level.get("text") or "" for level in levels]
        pairs = [(b, t) for b, t in zip(inner, texts, strict=True) if t]
        note_pt = ctx.fit_pt(pairs, max_pt=typo.BODY_MAX, min_pt=typo.FLOOR)
        for box, label, value in zip(note_boxes, inner, texts, strict=True):
            if value:
                ctx.card(box, radius=0.04)
                ctx.text(label, value, max_pt=note_pt, min_pt=note_pt, color=style.card_text,
                         anchor="middle")  # fmt: skip
