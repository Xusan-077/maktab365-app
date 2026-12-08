"""To'g'ri yoki noto'g'ri: 2–6 tasdiq, har birining yonida «T» / «N». Javoblar slayd izohida."""

from typing import Annotated, Literal

from pydantic import Field, StrictBool

from .. import typography as typo
from ..canvas import Canvas
from ..geometry import Box, centered_offset
from . import Heading, Strict, text
from ._parts import badge

NAME = "true_false"
BACKGROUND = "content"
DEFAULT_TITLE = "To'g'ri yoki noto'g'ri?"


class Statement(Strict):
    text: text(100)
    answer: StrictBool


class Schema(Strict):
    type: Literal["true_false"]
    title: Heading | None = None
    statements: Annotated[list[Statement], Field(min_length=2, max_length=6)]


SAMPLE = {
    "type": "true_false",
    "statements": [
        {"text": "Kolumb Hindistonga yetib borgan.", "answer": False},
        {"text": "Magellan ekspeditsiyasi dunyoni aylanib chiqdi.", "answer": True},
        {"text": "Karavella — yelkanli kema.", "answer": True},
    ],
}


def render(ctx: Canvas, slide: dict) -> str:
    body = ctx.heading(slide.get("title") or DEFAULT_TITLE)
    style = ctx.style
    statements = slide["statements"]
    count = len(statements)
    gap = 0.018
    row_h = min((body.h - gap * (count - 1)) / count, 0.13)
    block = count * row_h + (count - 1) * gap
    top = body.y + centered_offset(body.h, block, 0.2)
    rows = [Box(body.x, top + i * (row_h + gap), body.w, row_h) for i in range(count)]
    mark = min(row_h * 0.6, 0.06)
    chip_w = mark / ctx.aspect
    chips_w = 2 * chip_w + 0.04 / ctx.aspect
    left = 0.02 / ctx.aspect + chip_w + 0.015 / ctx.aspect
    boxes = [Box(r.x + left, r.y + 0.004, r.w - left - chips_w - 0.02 / ctx.aspect, r.h - 0.008)
             for r in rows]  # fmt: skip
    size = ctx.fit_pt([(b, s["text"]) for b, s in zip(boxes, statements, strict=True)],
                      max_pt=typo.BODY_MAX, min_pt=typo.FLOOR)  # fmt: skip
    for index, (statement, row, box) in enumerate(zip(statements, rows, boxes, strict=True), 1):
        ctx.card(row)
        y = row.y + (row.h - mark) / 2
        badge(ctx, Box(row.x + 0.015 / ctx.aspect, y, chip_w, mark), str(index))
        ctx.text(box, statement["text"], max_pt=size, min_pt=size, color=style.card_text,
                 anchor="middle")  # fmt: skip
        for offset, label in (
            (chips_w - chip_w, "N"),
            (chips_w - 2 * chip_w - 0.02 / ctx.aspect, "T"),
        ):
            chip = Box(row.right - 0.015 / ctx.aspect - chips_w + offset, y, chip_w, mark)
            ctx.ring(chip, style.accent, 2)
            ctx.text(
                chip,
                label,
                max_pt=typo.FLOOR,
                min_pt=typo.FLOOR,
                bold=True,
                color=style.card_text,
                align="center",
                anchor="middle",
            )
    answers = [f"{i}. {'T' if s['answer'] else 'N'}" for i, s in enumerate(statements, start=1)]
    return "Javoblar (T — to'g'ri, N — noto'g'ri): " + "; ".join(answers)
