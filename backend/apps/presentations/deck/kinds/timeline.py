"""Gorizontal vaqt chizig'i: 2–6 voqea (sana, ixtiyoriy sarlavha, qisqa matn)."""

from typing import Annotated, Literal

from pydantic import Field

from .. import typography as typo
from ..canvas import Canvas
from ..geometry import Box, centered_offset
from . import Heading, Strict, text, vertical_timeline
from ._parts import EDGE_ROOM

NAME = "timeline"
BACKGROUND = "content"


class Event(Strict):
    date: text(16)
    title: text(30) | None = None
    text: text(80)


class Schema(Strict):
    type: Literal["timeline"]
    title: Heading
    events: Annotated[list[Event], Field(min_length=2, max_length=6)]


SAMPLE = {
    "type": "timeline",
    "title": "Muhim sanalar",
    "events": [
        {"date": "1488", "title": "Diash", "text": "Afrikaning janubiy uchini aylanib o'tdi."},
        {"date": "1492", "title": "Kolumb", "text": "Amerika qirg'oqlariga yetib bordi."},
        {"date": "1498", "title": "Vasko da Gama", "text": "Hindistonga dengiz yo'lini ochdi."},
        {"date": "1522", "title": "Magellan", "text": "Dunyo bo'ylab birinchi safar yakunlandi."},
    ],
}


DOT = 0.032
PAD = 0.024
TITLE_MAX_H = 0.2


def _inner(ctx: Canvas, card: Box) -> Box:
    inner = card.shrink(0.014 / ctx.aspect, PAD)
    return inner.below(inner.y + EDGE_ROOM)


class _Plan:
    """O'lchamlar: sana, sarlavha, matn shrifti va kartalar balandligi (ustun eniga bog'liq)."""

    def __init__(self, ctx: Canvas, columns: list[Box], events: list[dict], card_top: float,
                 date_h: float):  # fmt: skip
        cards = [column.below(card_top) for column in columns]
        self.date_pt = ctx.fit_pt(
            [(Box(c.x, 0, c.w, date_h), e["date"]) for c, e in zip(columns, events, strict=True)],
            max_pt=typo.DATE, min_pt=typo.FLOOR, bold=True,
        )  # fmt: skip
        titled = [
            (Box(c.x, 0, _inner(ctx, c).w, TITLE_MAX_H), e["title"])
            for c, e in zip(cards, events, strict=True)
            if e.get("title")
        ]
        texts_of = [e["text"] for e in events]
        has_title = [bool(e.get("title")) for e in events]
        # Sarlavha va matn o'lchami birga: sarlavha kattaroq bo'lsin, lekin matnga joy qolsin.
        self.title_pt = self.title_h = 0.0
        self.text_pt = typo.FLOOR
        self.fits = False
        pt = typo.CARD_TITLE
        while True:
            whole = pt > typo.EMERGENCY  # eng kichik o'lchamgacha so'z bo'linmaydi
            title_h = max(
                (ctx.height_of(b, t, pt, bold=True, allow_break=not whole) for b, t in titled),
                default=0,
            )
            if title_h == float("inf"):
                pt -= 0.5
                continue
            self.title_pt, self.title_h = (pt if titled else 0), title_h
            boxes = [self.text_box(ctx, c, h) for c, h in zip(cards, has_title, strict=True)]
            self.text_pt = ctx.fit_pt(
                list(zip(boxes, texts_of, strict=True)), max_pt=typo.BODY_MAX, min_pt=typo.FLOOR
            )
            self.fits = fits = all(
                ctx.height_of(b, t, self.text_pt) <= b.h + 1e-3
                for b, t in zip(boxes, texts_of, strict=True)
            )
            if not titled or pt <= typo.EMERGENCY or (fits and self.text_pt <= pt):
                break
            pt -= 0.5
        need = max(
            (self.title_h + 0.008 if h else 0) + ctx.height_of(b, t, self.text_pt)
            for b, t, h in zip(boxes, texts_of, has_title, strict=True)
        )
        self.card_h = min(cards[0].h, need + 2 * PAD + EDGE_ROOM + 0.01)

    def title_box(self, ctx: Canvas, card: Box) -> Box:
        inner = _inner(ctx, card)
        return Box(inner.x, inner.y, inner.w, self.title_h)

    def text_box(self, ctx: Canvas, card: Box, has_title: bool) -> Box:
        inner = _inner(ctx, card)
        return inner.below(inner.y + self.title_h + 0.008) if has_title else inner


def _layout(ctx: Canvas, box: Box, events: list[dict]) -> tuple[_Plan, list[Box], float, float]:
    date_h = min(0.12, box.h * 0.2)
    offset = date_h + 0.03 + DOT / 2 + 0.035  # tepadan kartagacha
    columns = ctx.row(box, len(events), gap=0.02)
    return _Plan(ctx, columns, events, box.y + offset, date_h), columns, date_h, offset


def render(ctx: Canvas, slide: dict) -> None:
    body = ctx.heading(slide["title"])
    events = slide["events"]
    plan = _layout(ctx, body, events)[0]
    if plan.text_pt < typo.FLOOR - 1e-6:
        # Ustunlar tor — 22pt ga sig'maydi: vertikal ko'rinish (sana chapda, matn qatorda),
        # agar u kattaroq shrift bersa.
        vertical = vertical_timeline.draw(ctx, body, events, measure=True)
        if vertical > plan.text_pt or not plan.fits:
            vertical_timeline.draw(ctx, body, events)
            return
    _band(ctx, body, events)


def _band(ctx: Canvas, body: Box, events: list[dict]) -> None:
    style = ctx.style
    plan, columns, date_h, offset = _layout(ctx, body, events)
    top = body.y + centered_offset(body.h, offset + plan.card_h)
    line_y = top + date_h + 0.03
    card_top = top + offset

    ctx.line((body.x, line_y), (body.right, line_y), style.accent, width_pt=2.5)
    for event, column in zip(events, columns, strict=True):
        ctx.text(
            Box(column.x, top, column.w, date_h), event["date"], max_pt=plan.date_pt,
            min_pt=plan.date_pt, heading=True, color=style.accent_text(), align="center",
            anchor="bottom",
        )  # fmt: skip
        center = column.x + column.w / 2
        ctx.circle(Box(center - DOT / ctx.aspect / 2, line_y - DOT / 2, DOT / ctx.aspect, DOT),
                   style.accent)  # fmt: skip
        card = Box(column.x, card_top, column.w, plan.card_h)
        ctx.card(card)
        has_title = bool(event.get("title"))
        if has_title:
            ctx.text(
                plan.title_box(ctx, card), event["title"], max_pt=plan.title_pt,
                min_pt=plan.title_pt, heading=True, color=style.card_text, align="center",
            )  # fmt: skip
        ctx.text(
            plan.text_box(ctx, card, has_title), event["text"], max_pt=plan.text_pt,
            min_pt=plan.text_pt, color=style.card_text, align="center",
        )  # fmt: skip
