"""Muhokama savoli: katta savol va 0–4 yordamchi savol kartalarda."""

from typing import Annotated, Literal

from pydantic import Field

from .. import typography as typo
from ..canvas import Canvas
from ..geometry import Box
from ..style import readable_on
from . import Heading, Strict, text
from ._parts import columns_for

NAME = "discussion"
BACKGROUND = "content"
DEFAULT_TITLE = "Muhokama"


class Schema(Strict):
    type: Literal["discussion"]
    title: Heading | None = None
    question: text(200)
    prompts: Annotated[list[text(100)], Field(max_length=4)] = []


SAMPLE = {
    "type": "discussion",
    "title": "Fikr almashamiz",
    "question": "Kashfiyotlar dunyo uchun ko'proq foyda keltirdimi yoki zarar?",
    "prompts": [
        "Kimlar yutdi, kimlar yutqazdi?",
        "Bugungi globallashuv bilan qanday o'xshashlik bor?",
        "Siz dengizchi bo'lganingizda nima qilgan bo'lardingiz?",
    ],
}


def render(ctx: Canvas, slide: dict) -> None:
    body = ctx.heading(slide.get("title") or DEFAULT_TITLE)
    style = ctx.style
    prompts = slide.get("prompts") or []
    question_h = body.h * (0.42 if prompts else 0.8)
    card = Box(body.x, body.y + (0 if prompts else body.h * 0.1), body.w, question_h)
    ctx.card(card, style.accent)
    ctx.text(card.shrink(0.05 / ctx.aspect, 0.04), slide["question"], max_pt=36, min_pt=typo.FLOOR,
             heading=True, color=readable_on(style.accent), align="center",
             anchor="middle")  # fmt: skip
    if not prompts:
        return
    rest = Box(body.x, card.bottom + 0.03, body.w, body.bottom - card.bottom - 0.03)
    cols = columns_for(ctx, rest, len(prompts), wide=2.0)
    cells = ctx.grid(rest, len(prompts), cols, gap=0.02)
    inner = [cell.shrink(0.02 / ctx.aspect, 0.02) for cell in cells]
    size = ctx.fit_pt(
        list(zip(inner, prompts, strict=True)), max_pt=typo.BODY_MAX, min_pt=typo.FLOOR
    )
    for cell, box, prompt in zip(cells, inner, prompts, strict=True):
        ctx.card(cell)
        ctx.text(box, prompt, max_pt=size, min_pt=size, color=style.card_text, align="center",
                 anchor="middle")  # fmt: skip
