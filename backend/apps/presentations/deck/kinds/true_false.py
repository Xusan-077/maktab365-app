"""To'g'ri yoki noto'g'ri: 1–6 tasdiq raqamli ro'yxatda (javob belgisisiz — sinfda muhokama
qilinadi).

Eski JSON (`statements: [{text, answer}]`) ham qabul qilinadi: faqat matni olinadi."""

from typing import Annotated, Any, Literal

from pydantic import Field, model_validator

from ..canvas import Canvas
from . import Heading, Strict, text
from ._parts import numbered_rows

NAME = "true_false"
BACKGROUND = "content"
DEFAULT_TITLE = "To'g'ri yoki noto'g'ri?"


def statements_of(slide: dict) -> list[str]:
    """Yangi (matnlar) yoki eski (`{text, answer}`) shakldan tasdiqlar."""
    return [item["text"] if isinstance(item, dict) else item for item in slide["statements"]]


class Schema(Strict):
    type: Literal["true_false"]
    title: Heading | None = None
    statements: Annotated[list[text(100)], Field(min_length=1, max_length=6)]

    @model_validator(mode="before")
    @classmethod
    def _legacy(cls, data: Any) -> Any:
        items = data.get("statements") if isinstance(data, dict) else None
        if isinstance(items, list) and any(isinstance(item, dict) for item in items):
            texts = [item.get("text") if isinstance(item, dict) else item for item in items]
            return {**data, "statements": texts}
        return data


SAMPLE = {
    "type": "true_false",
    "statements": [
        "Kolumb Hindistonga yetib borgan.",
        "Magellan ekspeditsiyasi dunyoni aylanib chiqdi.",
        "Karavella — yelkanli kema.",
        "Vasko da Gama Afrikani aylanib o'tgan.",
        "Amerika materigi Kolumb nomi bilan atalgan.",
    ],
}


def render(ctx: Canvas, slide: dict) -> None:
    body = ctx.heading(slide.get("title") or DEFAULT_TITLE)
    numbered_rows(ctx, body, statements_of(slide))
