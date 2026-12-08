"""Test savoli: 4 variant (A–D). To'g'ri javob slaydda emas, izohda (Notes)."""

from typing import Annotated, Literal

from pydantic import Field, StrictInt

from .. import typography as typo
from ..canvas import Canvas
from ..geometry import Box
from . import Strict, text

NAME = "quiz"
BACKGROUND = "content"
LETTERS = "ABCD"
ANSWER_LABEL = "To‘g‘ri javob"


class Schema(Strict):
    type: Literal["quiz"]
    question: text(160)
    options: Annotated[list[text(80)], Field(min_length=4, max_length=4)]
    answer: Annotated[StrictInt, Field(ge=0, le=3)]


SAMPLE = {
    "type": "quiz",
    "question": "Hindistonga dengiz yo'lini kim ochgan?",
    "options": ["Xristofor Kolumb", "Vasko da Gama", "Fernan Magellan", "Amerigo Vespuchchi"],
    "answer": 1,
}


def _parts(ctx: Canvas, box: Box) -> tuple[Box, Box]:
    pad_y = min(0.025, box.h * 0.15)
    inner = box.shrink(pad_y / ctx.aspect, pad_y)
    badge = ctx.square(inner, min(inner.h, 0.075))
    gap_x = 0.015 / ctx.aspect
    return badge, Box(badge.right + gap_x, inner.y, inner.right - badge.right - gap_x, inner.h)


def render(ctx: Canvas, slide: dict) -> str:
    area = ctx.area
    style = ctx.style
    question = area.inner(0, 0, 1, 0.27)
    ctx.text(question, slide["question"], max_pt=34, min_pt=18, heading=True, anchor="bottom")
    body = area.below(question.bottom + 0.05)
    wide = ctx.width_in(body) / max(ctx.height_in(body), 0.01) >= 1.4
    boxes = ctx.grid(body, 4, 2 if wide else 1, gap=0.025)
    parts = [_parts(ctx, box) for box in boxes]
    size = ctx.fit_pt(
        [(p[1], option) for p, option in zip(parts, slide["options"], strict=True)],
        max_pt=typo.BODY_MAX, min_pt=typo.FLOOR,
    )  # fmt: skip
    for letter, option, box, (badge, text_box) in zip(
        LETTERS, slide["options"], boxes, parts, strict=True
    ):
        ctx.card(box)
        ctx.circle(badge, style.accent)
        ctx.text(
            badge,
            letter,
            max_pt=typo.BODY_MAX,
            min_pt=typo.FLOOR,
            bold=True,
            color=style.on_accent,
            decor=True,
            align="center",
            anchor="middle",
        )
        ctx.text(text_box, option, max_pt=size, min_pt=size, color=style.card_text, anchor="middle")
    answer = slide["answer"]
    return f"{ANSWER_LABEL}: {LETTERS[answer]}) {slide['options'][answer]}"
