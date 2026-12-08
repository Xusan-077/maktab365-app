"""1–4 ta karta: raqam, sarlavha va qisqa matn. Kam bo'lsa kartalar kengayib tekis joylashadi."""

import math
from typing import Annotated, Literal

from pydantic import Field

from .. import typography as typo
from ..canvas import Canvas
from ..geometry import Box, centered_offset
from . import Heading, Strict, text

NAME = "cards_4"
BACKGROUND = "content"


class Card(Strict):
    title: text(40)
    text: text(140)


class Schema(Strict):
    type: Literal["cards_4"]
    title: Heading
    items: Annotated[list[Card], Field(min_length=1, max_length=4)]


SAMPLE = {
    "type": "cards_4",
    "title": "Kashfiyotlar sabablari",
    "items": [
        {"title": "Savdo", "text": "Sharq ziravorlari va matolariga talab ortdi."},
        {"title": "Texnika", "text": "Kompas, astrolyabiya va karavella kemalari paydo bo'ldi."},
        {"title": "Bilim", "text": "Yer sharsimon ekani haqidagi g'oya keng tarqaldi."},
        {"title": "Boylik", "text": "Qirollar oltin va yangi yerlarga ega bo'lishni istadi."},
    ],
}


def _columns(ctx: Canvas, body: Box, count: int) -> int:
    if count <= 2:
        return count
    # Keng hududda bir qator, tor hududda 2 ustun (3 ta — 2 + 1 markazda).
    ratio = ctx.width_in(body) / max(ctx.height_in(body), 0.01)
    return count if ratio >= 2.2 else 2


GAP = 0.025
PAD = 0.028
BADGE = 0.07
INLINE_MIN_PT = 18  # sarlavha shu o'lchamda bir qatorga sig'sa — raqam yonida
TITLE_MAX_H = 0.13


def _inner(ctx: Canvas, cell: Box) -> Box:
    return cell.shrink(PAD / ctx.aspect, PAD)


def _inline(ctx: Canvas, cell: Box) -> tuple[Box, Box]:
    inner = _inner(ctx, cell)
    badge = ctx.square(Box(inner.x, inner.y, inner.w, BADGE), BADGE)
    gap_x = 0.012 / ctx.aspect
    return badge, Box(badge.right + gap_x, inner.y, inner.right - badge.right - gap_x, BADGE)


def _stacked_title(ctx: Canvas, cell: Box, height: float) -> Box:
    inner = _inner(ctx, cell)
    return Box(inner.x, inner.y + BADGE + 0.012, inner.w, height)


def render(ctx: Canvas, slide: dict) -> None:
    body = ctx.heading(slide["title"])
    items = slide["items"]
    style = ctx.style
    titles = [item["title"] for item in items]
    cols = _columns(ctx, body, len(items))
    rows = math.ceil(len(items) / cols)
    cells = ctx.grid(body, len(items), cols, gap=GAP)

    # Sarlavha: raqam yonida (bir qator) yoki raqam ostida (bir necha qator).
    inline_boxes = [_inline(ctx, cell)[1] for cell in cells]
    title_pt = ctx.fit_pt(
        list(zip(inline_boxes, titles, strict=True)),
        max_pt=typo.BODY_MAX,
        min_pt=typo.FLOOR,
        bold=True,
    )
    inline = title_pt >= INLINE_MIN_PT and all(
        ctx.height_of(box, title, title_pt, bold=True) <= BADGE
        for box, title in zip(inline_boxes, titles, strict=True)
    )

    def text_box(cell: Box, top: float) -> Box:
        inner = _inner(ctx, cell)
        return inner.below(inner.y + top)

    def text_fit(top: float) -> tuple[float, bool]:
        boxes = [
            (text_box(cell, top), item["text"]) for cell, item in zip(cells, items, strict=True)
        ]
        pt = ctx.fit_pt(boxes, max_pt=typo.BODY_MAX, min_pt=typo.FLOOR)
        return pt, all(ctx.height_of(box, text, pt) <= box.h + 1e-3 for box, text in boxes)

    if inline:
        title_h = 0.0
        text_top = BADGE + 0.02
        text_pt, _ = text_fit(text_top)
    else:
        # Sarlavha va matn birga: matn eng kichik o'lchamda ham sig'masa, sarlavha kichrayadi.
        probes = [_stacked_title(ctx, cell, TITLE_MAX_H) for cell in cells]
        pairs = list(zip(probes, titles, strict=True))
        title_pt = ctx.fit_pt(pairs, max_pt=typo.BODY_MAX, min_pt=typo.FLOOR, bold=True)
        while True:
            title_h = max(ctx.height_of(b, t, title_pt, bold=True) for b, t in pairs)
            text_top = BADGE + 0.012 + title_h + 0.01
            text_pt, fits = text_fit(text_top)
            if (fits and text_pt <= title_pt) or title_pt <= 13:
                break
            title_pt -= 0.5

    # Karta balandligi — eng uzun matnga yetarli (bo'sh karta ichi qolmaydi), hududdan oshmaydi.
    need = max(
        ctx.height_of(text_box(cell, text_top), item["text"], text_pt)
        for cell, item in zip(cells, items, strict=True)
    )
    card_h = min(cells[0].h, 2 * PAD + text_top + need + 0.01)
    block = rows * card_h + (rows - 1) * GAP
    top = body.y + centered_offset(body.h, block)
    cells = ctx.grid(Box(body.x, top, body.w, block), len(items), cols, gap=GAP)

    for number, (item, cell) in enumerate(zip(items, cells, strict=True), start=1):
        ctx.card(cell)
        badge, inline_title = _inline(ctx, cell)
        ctx.circle(badge, style.accent)
        ctx.text(
            badge,
            str(number),
            max_pt=typo.BODY_MAX,
            min_pt=typo.FLOOR,
            bold=True,
            color=style.on_accent,
            decor=True,
            align="center",
            anchor="middle",
        )
        title_box = inline_title if inline else _stacked_title(ctx, cell, title_h)
        ctx.text(
            title_box, item["title"], max_pt=title_pt, min_pt=title_pt, heading=True,
            color=style.card_text, anchor="middle" if inline else "top",
        )  # fmt: skip
        ctx.text(
            text_box(cell, text_top),
            item["text"],
            max_pt=text_pt,
            min_pt=text_pt,
            color=style.card_text,
        )
