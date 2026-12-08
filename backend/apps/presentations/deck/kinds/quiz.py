"""Savollar: 1–6 savol raqamli ro'yxatda (variant va javobsiz — o'qituvchi sinfda so'raydi).

Eski JSON (`question` + 4 `options` + `answer` — bitta savol) ham qabul qilinadi: savolning o'zi
ro'yxatga tushadi (bazadagi eski taqdimotlar qayta chizilganda ham)."""

from typing import Annotated, Any, Literal

from pydantic import Field, model_validator

from ..canvas import Canvas
from . import Heading, Strict, text
from ._parts import numbered_rows

NAME = "quiz"
BACKGROUND = "content"
DEFAULT_TITLE = "Savollar"


def questions_of(slide: dict) -> list[str]:
    """Yangi (`questions`) yoki eski (`question`) shakldan savollar ro'yxati."""
    if slide.get("questions"):
        return list(slide["questions"])
    return [slide["question"]] if slide.get("question") else []


class Schema(Strict):
    type: Literal["quiz"]
    title: Heading | None = None
    questions: Annotated[list[text(160)], Field(min_length=1, max_length=6)]

    @model_validator(mode="before")
    @classmethod
    def _legacy(cls, data: Any) -> Any:
        if isinstance(data, dict) and "question" in data and "questions" not in data:
            rest = {k: v for k, v in data.items() if k not in ("question", "options", "answer")}
            return {**rest, "questions": [data["question"]]}
        return data


SAMPLE = {
    "type": "quiz",
    "title": "O'zingizni tekshiring",
    "questions": [
        "Hindistonga dengiz yo'lini kim ochgan?",
        "Kolumb qaysi yili Amerika qirg'oqlariga yetib bordi?",
        "Magellan ekspeditsiyasi nimani isbotladi?",
        "Karavella qanday kema edi?",
        "Kashfiyotlar Yevropa savdosiga qanday ta'sir qildi?",
    ],
}


def render(ctx: Canvas, slide: dict) -> None:
    body = ctx.heading(slide.get("title") or DEFAULT_TITLE)
    numbered_rows(ctx, body, questions_of(slide))
