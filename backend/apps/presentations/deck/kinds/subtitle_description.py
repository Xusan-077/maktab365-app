"""Sarlavha, kichik sarlavha va izoh matni (bo'lim boshi yoki kirish slaydi)."""

from typing import Literal

from ..canvas import Canvas
from . import Heading, Strict, text

NAME = "subtitle_description"
BACKGROUND = "content"


class Schema(Strict):
    type: Literal["subtitle_description"]
    title: Heading
    subtitle: text(100)
    description: text(400)


SAMPLE = {
    "type": "subtitle_description",
    "title": "Kashfiyotlar davri",
    "subtitle": "XV asr oxiri — XVI asr boshlari",
    "description": (
        "Yevropaliklar Sharq mamlakatlariga yangi dengiz yo'llarini qidira boshladi. Kompas, "
        "astrolyabiya va karavella kemalari uzoq safarlarni mumkin qildi. Natijada yangi "
        "materiklar va okeanlar xaritaga tushirildi."
    ),
}


def render(ctx: Canvas, slide: dict) -> None:
    body = ctx.heading(slide["title"])
    ctx.text(
        body.inner(0, 0, 1, 0.2),
        slide["subtitle"],
        max_pt=26,
        min_pt=16,
        bold=True,
        color=ctx.style.accent_text(),
    )
    ctx.text(body.inner(0, 0.24, 1, 0.76), slide["description"], max_pt=24, min_pt=14)
