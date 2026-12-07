"""Shablonli taqdimot (JSON) sxemasi — 8 ta slayd turi. Backend uchun yagona manba.

Frontend `src/lib/template-decks/schema.ts` (zod) bilan bir xil qoidalar va xato kodlari;
umumiy holatlar `contracts/fixtures/template-deck-rules.json`. Matn oddiy matn: HTML
`sanitize.strip_html_deep` bilan olib tashlanadi, frontend uni faqat matn sifatida chizadi.
"""

from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, RootModel, StrictInt, StringConstraints

MIN_SLIDES = 10
MAX_SLIDES = 16
# Slayd sahifaga sig'masa bo'linadi (frontend `split.ts` bilan bir xil); limitlar 2 sahifaga yetadi.
SPLIT_ITEMS = 4
SPLIT_ROWS = 6
MAX_ITEMS = 8
MAX_ROWS = 12


def _text(max_length: int):
    return Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=max_length)
    ]


Heading = _text(60)  # sarlavhalar
Subtitle = _text(120)
Item = _text(120)  # plan / points / summary bandi
Definition = _text(300)
Question = _text(160)
Option = _text(80)
StatValue = _text(20)
Cell = _text(60)
ColumnName = _text(40)


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class DeckTitleSlide(Strict):
    type: Literal["title"]
    title: Heading
    subtitle: Subtitle | None = None


class DeckPlanSlide(Strict):
    type: Literal["plan"]
    items: Annotated[list[Item], Field(min_length=1, max_length=MAX_ITEMS)]


class DeckDefinitionSlide(Strict):
    type: Literal["definition"]
    term: Heading
    text: Definition


class DeckPointsSlide(Strict):
    type: Literal["points"]
    title: Heading
    items: Annotated[list[Item], Field(min_length=1, max_length=MAX_ITEMS)]


class DeckStat(Strict):
    value: StatValue
    label: Heading


class DeckFactsSlide(Strict):
    type: Literal["facts"]
    title: Heading
    stats: Annotated[list[DeckStat], Field(min_length=1, max_length=4)]


class DeckTableSlide(Strict):
    type: Literal["table"]
    title: Heading
    columns: Annotated[list[ColumnName], Field(min_length=2, max_length=5)]
    rows: Annotated[
        list[Annotated[list[Cell], Field(min_length=2, max_length=5)]],
        Field(min_length=1, max_length=MAX_ROWS),
    ]


class DeckQuizSlide(Strict):
    type: Literal["quiz"]
    question: Question
    options: Annotated[list[Option], Field(min_length=4, max_length=4)]
    answer: Annotated[StrictInt, Field(ge=0, le=3)]


class DeckSummarySlide(Strict):
    type: Literal["summary"]
    items: Annotated[list[Item], Field(min_length=1, max_length=MAX_ITEMS)]


DeckSlide = Annotated[
    DeckTitleSlide
    | DeckPlanSlide
    | DeckDefinitionSlide
    | DeckPointsSlide
    | DeckFactsSlide
    | DeckTableSlide
    | DeckQuizSlide
    | DeckSummarySlide,
    Field(discriminator="type"),
]
DECK_SLIDE_TYPES = ("title", "plan", "definition", "points", "facts", "table", "quiz", "summary")


class DeckSlides(RootModel[list[DeckSlide]]):
    """OpenAPI uchun: slaydlar ro'yxati (discriminated union)."""
