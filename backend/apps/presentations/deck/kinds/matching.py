"""Moslashtirish: chapda raqamli tushunchalar, o'ngda aralashtirilgan harfli javoblar.
To'g'ri juftlar slayd izohida."""

from typing import Annotated, Literal

from pydantic import Field

from .. import typography as typo
from ..canvas import Canvas
from ..geometry import Box, centered_offset
from . import Heading, Strict, text
from ._parts import LETTERS, badge, shuffled

NAME = "matching"
BACKGROUND = "content"
DEFAULT_TITLE = "Moslashtiring"


class Pair(Strict):
    left: text(60)
    right: text(80)


class Schema(Strict):
    type: Literal["matching"]
    title: Heading | None = None
    pairs: Annotated[list[Pair], Field(min_length=2, max_length=6)]


SAMPLE = {
    "type": "matching",
    "pairs": [
        {"left": "Kolumb", "right": "Amerika qirg'oqlariga yetdi"},
        {"left": "Vasko da Gama", "right": "Hindistonga dengiz yo'lini ochdi"},
        {"left": "Magellan", "right": "Dunyo aylana safarini boshladi"},
        {"left": "Diash", "right": "Yaxshi Umid burnini aylandi"},
    ],
}


def render(ctx: Canvas, slide: dict) -> str:
    body = ctx.heading(slide.get("title") or DEFAULT_TITLE)
    style = ctx.style
    pairs = slide["pairs"]
    order = shuffled(pairs, "|".join(p["left"] for p in pairs))
    count = len(pairs)
    gap = 0.018
    row_h = min((body.h - gap * (count - 1)) / count, 0.13)
    block = count * row_h + (count - 1) * gap
    top = body.y + centered_offset(body.h, block, 0.2)
    col_gap = 0.05 / ctx.aspect
    left_w = (body.w - col_gap) * 0.42
    right_w = body.w - col_gap - left_w
    mark = min(row_h * 0.6, 0.06)
    pad = 0.015 / ctx.aspect
    text_x = pad + mark / ctx.aspect + pad

    def rows(x: float, width: float) -> list[Box]:
        return [Box(x, top + i * (row_h + gap), width, row_h) for i in range(count)]

    lefts = rows(body.x, left_w)
    rights = rows(body.x + left_w + col_gap, right_w)

    def inner(box: Box) -> Box:
        return Box(box.x + text_x, box.y + 0.004, box.w - text_x - pad, box.h - 0.008)

    left_texts = [p["left"] for p in pairs]
    right_texts = [pairs[i]["right"] for i in order]
    size = ctx.fit_pt(
        [(inner(b), t) for b, t in zip(lefts, left_texts, strict=True)]
        + [(inner(b), t) for b, t in zip(rights, right_texts, strict=True)],
        max_pt=typo.BODY_MAX, min_pt=typo.FLOOR,
    )  # fmt: skip
    for column, labels, texts, color in (
        (lefts, [str(i + 1) for i in range(count)], left_texts, style.accent),
        (rights, list(LETTERS[:count]), right_texts, style.accent2),
    ):
        for box, label, value in zip(column, labels, texts, strict=True):
            ctx.card(box)
            badge(ctx, Box(box.x + pad, box.y + (box.h - mark) / 2, mark / ctx.aspect, mark),
                  label, color)  # fmt: skip
            ctx.text(inner(box), value, max_pt=size, min_pt=size, color=style.card_text,
                     anchor="middle")  # fmt: skip
    answers = [f"{i + 1}–{LETTERS[order.index(i)]}" for i in range(count)]
    return "Javoblar: " + ", ".join(answers)
