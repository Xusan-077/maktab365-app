"""Mustaqil topshiriq: vazifa matni, 0–5 kichik band va maslahat (ixtiyoriy)."""

from typing import Annotated, Literal

from pydantic import Field

from .. import typography as typo
from ..canvas import Canvas
from ..geometry import Box
from ..style import readable_on
from . import Heading, Strict, text
from ._parts import numbered_rows

NAME = "task"
BACKGROUND = "content"
DEFAULT_TITLE = "Mustaqil topshiriq"


class Schema(Strict):
    type: Literal["task"]
    title: Heading | None = None
    text: text(200)
    items: Annotated[list[text(90)], Field(max_length=4)] = []
    hint: text(120) | None = None


SAMPLE = {
    "type": "task",
    "title": "Uyga vazifa",
    "text": "Dunyo xaritasida buyuk dengizchilarning yo'llarini turli ranglar bilan belgilang.",
    "items": ["Kolumb yo'li — qizil", "Vasko da Gama yo'li — ko'k", "Magellan yo'li — yashil"],
    "hint": "Darslikning 45-betidagi xaritadan foydalaning.",
}


def render(ctx: Canvas, slide: dict) -> None:
    body = ctx.heading(slide.get("title") or DEFAULT_TITLE)
    style = ctx.style
    items = slide.get("items") or []
    hint = slide.get("hint")
    hint_h = min(0.1, body.h * 0.17) if hint else 0
    bottom = body.bottom - (hint_h + 0.02 if hint else 0)
    text_h = (bottom - body.y) * (0.32 if items else 1.0)
    card = Box(body.x, body.y, body.w, text_h)
    ctx.card(card)
    ctx.text(card.shrink(0.03 / ctx.aspect, 0.025), slide["text"], max_pt=26, min_pt=typo.FLOOR,
             color=style.card_text, anchor="middle")  # fmt: skip
    if items:
        rest = Box(body.x, card.bottom + 0.02, body.w, bottom - card.bottom - 0.02)
        numbered_rows(ctx, rest, items, max_pt=typo.BODY_MAX, max_row=0.1)
    if hint:
        box = Box(body.x, body.bottom - hint_h, body.w, hint_h)
        ctx.card(box, style.accent)
        ctx.text(box.shrink(0.025 / ctx.aspect, 0.01), "Maslahat: " + hint, max_pt=typo.BODY_MAX,
                 min_pt=typo.FLOOR, color=readable_on(style.accent), anchor="middle")  # fmt: skip
