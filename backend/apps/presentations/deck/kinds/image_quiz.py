"""Rasmli savol: rasm, savol va 2–4 variant (A, B, C, D). To'g'ri javob slaydda ko'rsatilmaydi —
ma'ruzachi izohiga (Notes) yoziladi."""

from typing import Annotated, Literal

from pydantic import Field, model_validator

from ..canvas import Canvas
from ..geometry import Box
from . import Heading, Strict, text
from ._parts import ImageRef, image_slot, numbered_rows, placeholder

NAME = "image_quiz"
BACKGROUND = "content"
DEFAULT_TITLE = "Rasmga qarab javob bering"
LETTERS = ["A", "B", "C", "D"]


class Schema(Strict):
    type: Literal["image_quiz"]
    title: Heading | None = None
    image: ImageRef
    question: text(90)
    options: Annotated[list[text(45)], Field(min_length=2, max_length=4)]
    answer: Annotated[int, Field(ge=1, le=4)]  # to'g'ri variant tartib raqami (1 dan)

    @model_validator(mode="after")
    def _answer_in_options(self):
        if self.answer > len(self.options):
            raise ValueError("answer_out_of_range")
        return self


SAMPLE = {
    "type": "image_quiz",
    "title": "Rasmga qarab javob bering",
    "image": {"description": "Noma'lum hujayra organoidi (mikroskop rasmi)", "asset_id": None},
    "question": "Rasmda ko'rsatilgan organoid qaysi vazifani bajaradi?",
    "options": ["Fotosintez", "Oqsil sintezi", "Energiya hosil qilish", "Irsiy ma'lumot saqlash"],
    "answer": 3,
}


def render(ctx: Canvas, slide: dict) -> str:
    body = ctx.heading(slide.get("title") or DEFAULT_TITLE)
    gap = 0.03 / ctx.aspect
    image_w = body.w * 0.4
    frame = Box(body.x, body.y, image_w, body.h)
    area = Box(frame.right + gap, body.y, body.w - image_w - gap, body.h)
    if not image_slot(ctx, frame, slide["image"]):
        placeholder(ctx, frame, slide["image"])
    options = slide["options"]
    question_h = area.h * 0.36
    ctx.text(Box(area.x, area.y, area.w, question_h), slide["question"], max_pt=30, min_pt=22,
             heading=True, color=ctx.style.heading_color, anchor="middle")  # fmt: skip
    rows = Box(area.x, area.y + question_h, area.w, area.h - question_h)
    numbered_rows(ctx, rows, options, labels=LETTERS[: len(options)], max_row=0.12)
    return f"To'g'ri javob: {LETTERS[slide['answer'] - 1]}) {options[slide['answer'] - 1]}"
