"""1–3 ta katta karta bir qatorda (tor hududda — ustma-ust)."""

from typing import Annotated, Literal

from pydantic import Field

from ..canvas import Canvas
from . import Heading, Strict, text
from ._parts import cards, columns_for

NAME = "cards_3"
BACKGROUND = "content"


class Card(Strict):
    title: text(40)
    text: text(200)


class Schema(Strict):
    type: Literal["cards_3"]
    title: Heading
    items: Annotated[list[Card], Field(min_length=1, max_length=3)]


SAMPLE = {
    "type": "cards_3",
    "title": "Kashfiyotlar natijalari",
    "items": [
        {"title": "Iqtisod", "text": "Yevropaga oltin, kumush va yangi mahsulotlar oqib keldi."},
        {
            "title": "Fan",
            "text": "Geografiya va kartografiya tez rivojlandi, xaritalar aniqlashdi.",
        },
        {"title": "Siyosat", "text": "Ispaniya va Portugaliya dengiz imperiyalariga aylandi."},
    ],
}


def render(ctx: Canvas, slide: dict) -> None:
    body = ctx.heading(slide["title"])
    items = slide["items"]
    cols = columns_for(ctx, body, len(items), wide=1.6)
    cards(ctx, body, items, len(items) if cols == len(items) else 1)
