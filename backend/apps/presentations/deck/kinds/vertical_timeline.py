"""Vertikal vaqt chizig'i: chapda chiziq va nuqtalar, sana, yonida voqea kartasi (2–5)."""

from typing import Annotated, Literal

from pydantic import Field

from .. import typography as typo
from ..canvas import Canvas
from ..geometry import Box, centered_offset
from . import Heading, Strict, text

NAME = "vertical_timeline"
BACKGROUND = "content"


class Event(Strict):
    date: text(16)
    title: text(30) | None = None
    text: text(70)


class Schema(Strict):
    type: Literal["vertical_timeline"]
    title: Heading
    events: Annotated[list[Event], Field(min_length=2, max_length=5)]


SAMPLE = {
    "type": "vertical_timeline",
    "title": "Magellan safari",
    "events": [
        {"date": "1519", "title": "Jo'nash", "text": "Besh kema Ispaniyadan g'arbga suzdi."},
        {"date": "1520", "title": "Bo'g'oz", "text": "Janubiy Amerikadagi bo'g'ozdan o'tildi."},
        {"date": "1521", "text": "Filippinda Magellan halok bo'ldi."},
        {"date": "1522", "title": "Qaytish", "text": "Bitta kema dunyoni aylanib qaytdi."},
    ],
}


def _event_text(event: dict) -> str:
    """Sarlavha va matn bitta xatboshida — past qatorlarda joy tejaladi."""
    return f"{event['title']}: {event['text']}" if event.get("title") else event["text"]


def render(ctx: Canvas, slide: dict) -> None:
    draw(ctx, ctx.heading(slide["title"]), slide["events"])


def draw(ctx: Canvas, body: Box, events: list[dict], *, measure: bool = False) -> float:
    """Vertikal vaqt chizig'i (gorizontal `timeline` tor hududda ham shuni ishlatadi).
    `measure` — chizmaydi, matn shriftini qaytaradi (sig'masa 0)."""
    style = ctx.style
    count = len(events)
    gap = 0.018
    row_h = min((body.h - gap * (count - 1)) / count, 0.17)
    block = count * row_h + (count - 1) * gap
    top = body.y + centered_offset(body.h, block, 0.2)
    date_w = min(body.w * 0.2, 0.2 / ctx.aspect * 1.4)
    line_x = body.x + date_w + 0.03 / ctx.aspect
    card_x = line_x + 0.03 / ctx.aspect
    dot = 0.03
    rows = [Box(body.x, top + i * (row_h + gap), body.w, row_h) for i in range(count)]
    cards = [Box(card_x, r.y, body.right - card_x, r.h) for r in rows]
    inner = [c.shrink(0.02 / ctx.aspect, min(0.015, c.h * 0.1)) for c in cards]
    size = ctx.fit_pt([(b, _event_text(e)) for b, e in zip(inner, events, strict=True)],
                      max_pt=typo.BODY_MAX, min_pt=typo.FLOOR)  # fmt: skip
    if measure:
        fits = all(ctx.fits(b, _event_text(e), size) for b, e in zip(inner, events, strict=True))
        return size if fits else 0.0
    date_boxes = [Box(r.x, r.y, date_w, r.h) for r in rows]
    date_pt = ctx.fit_pt([(b, e["date"]) for b, e in zip(date_boxes, events, strict=True)],
                         max_pt=typo.DATE, min_pt=typo.FLOOR, bold=True)  # fmt: skip
    ctx.line((line_x, rows[0].y + row_h / 2), (line_x, rows[-1].y + row_h / 2), style.accent, 3)
    for event, row, card, box, date_box in zip(events, rows, cards, inner, date_boxes, strict=True):
        ctx.text(date_box, event["date"], max_pt=date_pt, min_pt=date_pt, heading=True,
                 color=style.accent_text(), align="right", anchor="middle")  # fmt: skip
        ctx.circle(Box(line_x - dot / ctx.aspect / 2, row.y + row.h / 2 - dot / 2,
                       dot / ctx.aspect, dot), style.accent)  # fmt: skip
        ctx.card(card)
        ctx.text(box, _event_text(event), max_pt=size, min_pt=size, color=style.card_text,
                 anchor="middle")  # fmt: skip
    return size
