"""Yakuniy slayd: «E'tiboringiz uchun rahmat!» va izoh (sinf, dars mavzusi). Taqdimotning oxirgi
sahifasi; titul fonida, o'rtada. JSON'da bo'lmasa, to'liq taqdimot oxiriga o'zi qo'shiladi
(`render.ending_slide`)."""

from typing import Literal

from ..canvas import Canvas
from . import Heading, Strict, text, title

NAME = "ending"
BACKGROUND = "title"
THANKS = "E'tiboringiz uchun rahmat!"


class Schema(Strict):
    type: Literal["ending"]
    title: Heading = THANKS
    description: text(120) | None = None


SAMPLE = {
    "type": "ending",
    "title": THANKS,
    "description": "8-sinf · Buyuk geografik kashfiyotlar",
}


def render(ctx: Canvas, slide: dict) -> None:
    # Titul bilan bir xil ko'rinish: sarlavha, accent chiziq, tagida izoh.
    title.render(
        ctx,
        {
            "type": "title",
            "title": slide.get("title") or THANKS,
            "subtitle": slide.get("description"),
        },
    )
