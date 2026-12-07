"""2–4 ta karta doim 2 ustunli to'rda (2×2): raqam, sarlavha, matn."""

from typing import Annotated, Literal

from pydantic import Field

from ..canvas import Canvas
from . import Heading, Strict, text
from ._parts import cards

NAME = "cards_2x2"
BACKGROUND = "content"


class Card(Strict):
    title: text(40)
    text: text(140)


class Schema(Strict):
    type: Literal["cards_2x2"]
    title: Heading
    items: Annotated[list[Card], Field(min_length=2, max_length=4)]


SAMPLE = {
    "type": "cards_2x2",
    "title": "Dengizchilik asboblari",
    "items": [
        {"title": "Kompas", "text": "Ochiq dengizda shimol tomonni aniqlashga yordam berdi."},
        {"title": "Astrolyabiya", "text": "Yulduzlar balandligi bo'yicha kenglikni o'lchadi."},
        {"title": "Karavella", "text": "Yengil va tez kema shamolga qarshi ham suza olardi."},
        {"title": "Portolan", "text": "Qirg'oq va portlar aniq chizilgan dengiz xaritasi."},
    ],
}


def render(ctx: Canvas, slide: dict) -> None:
    body = ctx.heading(slide["title"])
    cards(ctx, body, slide["items"], 2 if ctx.width_in(body) > 4 else 1)
