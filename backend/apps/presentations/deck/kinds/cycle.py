"""Aylanma jarayon (3–5 bosqich): chapda halqa va raqamlar, o'ngda bosqichlar ro'yxati."""

import math
from typing import Annotated, Literal

from pydantic import Field

from .. import typography as typo
from ..canvas import Canvas
from ..geometry import Box
from . import Heading, Strict, text
from ._parts import badge, numbered_rows

NAME = "cycle"
BACKGROUND = "content"


class Step(Strict):
    title: text(24)
    text: text(60)


class Schema(Strict):
    type: Literal["cycle"]
    title: Heading
    center: text(30) | None = None
    steps: Annotated[list[Step], Field(min_length=3, max_length=5)]


SAMPLE = {
    "type": "cycle",
    "title": "Suvning tabiatda aylanishi",
    "center": "Suv aylanishi",
    "steps": [
        {"title": "Bug'lanish", "text": "Quyosh issig'ida suv bug'ga aylanadi."},
        {"title": "Kondensatsiya", "text": "Bug' sovib, bulut hosil qiladi."},
        {"title": "Yog'ingarchilik", "text": "Yomg'ir va qor yerga tushadi."},
        {"title": "Oqim", "text": "Suv daryo orqali dengizga qaytadi."},
    ],
}


def render(ctx: Canvas, slide: dict) -> None:
    body = ctx.heading(slide["title"])
    style = ctx.style
    steps = slide["steps"]
    items = [f"{step['title']}: {step['text']}" for step in steps]
    wide = ctx.width_in(body) / max(ctx.height_in(body), 0.01) >= 1.5
    if not wide:
        numbered_rows(ctx, body, items, max_pt=typo.BODY_MAX)
        return
    size = min(body.h, body.w * 0.4 * ctx.aspect)  # halqa diametri (bo'y ulushida)
    diameter_w = size / ctx.aspect
    ring = Box(body.x, body.y + (body.h - size) / 2, diameter_w, size)
    node = min(0.1, size * 0.22)
    radius_y = (size - node) / 2
    radius_x = radius_y / ctx.aspect
    cx, cy = ring.x + ring.w / 2, ring.y + ring.h / 2
    ctx.ring(Box(cx - radius_x, cy - radius_y, 2 * radius_x, 2 * radius_y), style.accent, 3)
    if slide.get("center"):
        inner = Box(cx - radius_x * 0.6, cy - radius_y * 0.35, radius_x * 1.2, radius_y * 0.7)
        ctx.text(inner, slide["center"], max_pt=typo.BODY_MAX, min_pt=typo.FLOOR, heading=True,
                 color=style.accent_text(), align="center", anchor="middle")  # fmt: skip
    for index in range(len(steps)):
        angle = -math.pi / 2 + 2 * math.pi * index / len(steps)
        x = cx + radius_x * math.cos(angle)
        y = cy + radius_y * math.sin(angle)
        box = Box(x - node / ctx.aspect / 2, y - node / 2, node / ctx.aspect, node)
        badge(ctx, box, str(index + 1), style.accent if index % 2 == 0 else style.accent2)
    gap = 0.03 / ctx.aspect
    rows = Box(ring.right + gap, body.y, body.right - ring.right - gap, body.h)
    numbered_rows(ctx, rows, items, max_pt=typo.BODY_MAX)
