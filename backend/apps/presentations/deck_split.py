"""Slaydni sahifalarga bo'lish (frontend `lib/template-decks/split.ts` bilan bir xil qoida).

points/plan/summary — 4 tadan ortiq band, table — 6 qatordan ortiq bo'lsa keyingi sahifaga o'tadi.
Bandlar teng bo'linadi (7 → 4+3, 5 → 3+2), yetim qator qolmaydi. Kontrakt:
`contracts/fixtures/template-deck-split.json`.
"""

import math
from dataclasses import dataclass

from .deck_schemas import SPLIT_ITEMS, SPLIT_ROWS


@dataclass(frozen=True)
class DeckPage:
    slide_index: int
    slide: dict
    # (1 dan boshlanadigan bo'lak, jami) yoki bo'linmagan bo'lsa `None`.
    part: tuple[int, int] | None
    offset: int


def _chunks(items: list, limit: int) -> list[list]:
    if len(items) <= limit:
        return [items]
    size = math.ceil(len(items) / math.ceil(len(items) / limit))
    return [items[at : at + size] for at in range(0, len(items), size)]


def split_slide(slide: dict) -> list[dict]:
    if slide["type"] in ("points", "plan", "summary"):
        return [{**slide, "items": part} for part in _chunks(slide["items"], SPLIT_ITEMS)]
    if slide["type"] == "table":
        return [{**slide, "rows": part} for part in _chunks(slide["rows"], SPLIT_ROWS)]
    return [slide]


def deck_pages(slides: list[dict]) -> list[DeckPage]:
    pages: list[DeckPage] = []
    for index, slide in enumerate(slides):
        parts = split_slide(slide)
        offset = 0
        for number, part in enumerate(parts, start=1):
            pages.append(
                DeckPage(index, part, (number, len(parts)) if len(parts) > 1 else None, offset)
            )
            offset += len(part.get("items") or part.get("rows") or [])
    return pages
