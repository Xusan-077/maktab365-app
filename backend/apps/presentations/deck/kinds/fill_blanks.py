"""Bo'sh joyni to'ldirish: 1–5 gap, har birida `___` (bo'sh joy). Javoblar slayd izohida."""

from typing import Annotated, Literal

from pydantic import AfterValidator, Field
from pydantic_core import PydanticCustomError

from .. import typography as typo
from ..canvas import Canvas
from . import Heading, Strict, text
from ._parts import numbered_rows

NAME = "fill_blanks"
BACKGROUND = "content"
DEFAULT_TITLE = "Bo'sh joyni to'ldiring"
BLANK = "___"
SHOWN = "________"


def _has_blank(value: str) -> str:
    if BLANK not in value:
        raise PydanticCustomError("blank_missing", "Gapda ___ yo'q")
    return value


class Sentence(Strict):
    text: Annotated[text(160), AfterValidator(_has_blank)]
    answer: text(60) | None = None


class Schema(Strict):
    type: Literal["fill_blanks"]
    title: Heading | None = None
    sentences: Annotated[list[Sentence], Field(min_length=1, max_length=5)]


SAMPLE = {
    "type": "fill_blanks",
    "sentences": [
        {"text": "Amerikani ___ yilda Kolumb kashf etgan.", "answer": "1492"},
        {"text": "Hindistonga dengiz yo'lini ___ ochgan.", "answer": "Vasko da Gama"},
        {"text": "Dunyoni birinchi aylanib chiqqan ekspeditsiya rahbari — ___.",
         "answer": "Magellan"},
    ],
}  # fmt: skip


def _shown(value: str) -> str:
    import re

    return re.sub(r"_{3,}", SHOWN, value)


def render(ctx: Canvas, slide: dict) -> str | None:
    body = ctx.heading(slide.get("title") or DEFAULT_TITLE)
    sentences = slide["sentences"]
    numbered_rows(
        ctx, body, [_shown(s["text"]) for s in sentences], max_pt=typo.BODY_MAX, max_row=0.13
    )
    answers = [f"{i}. {s['answer']}" for i, s in enumerate(sentences, start=1) if s.get("answer")]
    return "Javoblar: " + "; ".join(answers) if answers else None
