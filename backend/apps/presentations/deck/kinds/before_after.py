"""Avval va keyin: ikki ro'yxatli karta, orasida strelka."""

from typing import Annotated, Literal

from pydantic import Field

from ..canvas import Canvas
from ..geometry import Box
from . import Heading, Strict, text
from ._parts import list_row

NAME = "before_after"
BACKGROUND = "content"
BEFORE, AFTER = "Avval", "Keyin"


class Side(Strict):
    title: text(30) | None = None
    items: Annotated[list[text(90)], Field(min_length=1, max_length=4)]


class Schema(Strict):
    type: Literal["before_after"]
    title: Heading
    before: Side
    after: Side


SAMPLE = {
    "type": "before_after",
    "title": "Dunyo xaritasi o'zgardi",
    "before": {"title": "XV asrgacha", "items": ["Uch materik ma'lum edi", "Okean chegarasi —"
                                                 " dunyo oxiri deb o'ylangan"]},
    "after": {"title": "XVI asrda", "items": ["Amerika va Tinch okeani xaritaga tushdi",
                                              "Yer sharsimon ekani isbotlandi"]},
}  # fmt: skip


def render(ctx: Canvas, slide: dict) -> None:
    body = ctx.heading(slide["title"])
    style = ctx.style
    arrow_w = 0.07 / ctx.aspect
    gap = 0.02 / ctx.aspect
    side_w = (body.w - arrow_w - 2 * gap) / 2
    left = Box(body.x, body.y, side_w, body.h)
    right = Box(body.right - side_w, body.y, side_w, body.h)
    before, after = slide["before"], slide["after"]
    list_row(ctx, [left, right], [
        {"items": before["items"], "title": before.get("title") or BEFORE, "color": style.accent2},
        {"items": after["items"], "title": after.get("title") or AFTER, "color": style.accent},
    ])  # fmt: skip
    ctx.arrow(Box(left.right + gap, body.y + body.h / 2 - 0.04, arrow_w, 0.08), style.accent)
