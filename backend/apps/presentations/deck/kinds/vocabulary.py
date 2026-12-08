"""Lug'at: 2–8 so'z, har birida tarjima va misol (ixtiyoriy) — kartalarda."""

from typing import Annotated, Literal

from pydantic import Field

from .. import typography as typo
from ..canvas import Canvas
from . import Heading, Strict, text
from ._parts import cards, columns_for

NAME = "vocabulary"
BACKGROUND = "content"
DEFAULT_TITLE = "Yangi so'zlar"


class Word(Strict):
    word: text(30)
    translation: text(30)
    example: text(48) | None = None


class Schema(Strict):
    type: Literal["vocabulary"]
    title: Heading | None = None
    words: Annotated[list[Word], Field(min_length=2, max_length=6)]


SAMPLE = {
    "type": "vocabulary",
    "title": "Vocabulary: travel",
    "words": [
        {"word": "voyage", "translation": "dengiz safari", "example": "The voyage took 3 years."},
        {"word": "explorer", "translation": "tadqiqotchi, kashfiyotchi"},
        {"word": "compass", "translation": "kompas", "example": "Sailors used a compass."},
        {"word": "coast", "translation": "qirg'oq"},
    ],
}


def render(ctx: Canvas, slide: dict) -> None:
    body = ctx.heading(slide.get("title") or DEFAULT_TITLE)
    words = slide["words"]
    items = [
        {"title": w["word"],
         "text": [w["translation"], w["example"]] if w.get("example") else w["translation"]}
        for w in words
    ]  # fmt: skip
    wide = ctx.width_in(body) > 8
    if len(words) > 4:
        cols = 3 if wide else 2
    elif len(words) == 4:
        cols = 2
    else:
        cols = columns_for(ctx, body, len(words), wide=2.0)
    cards(ctx, body, items, cols, numbered=False, text_max=typo.BODY_MAX, gap=0.02)
