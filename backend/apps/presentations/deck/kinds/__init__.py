"""Har type alohida modulda: `Schema` (Pydantic), `render(ctx, slide) -> notes | None`, `SAMPLE`.

Yangi type qo'shish: modul yozing va `registry.py` dagi `MODULES` ga qo'shing.
"""

from typing import Annotated

from pydantic import BaseModel, ConfigDict, StringConstraints


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


def text(max_length: int):
    return Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=max_length)
    ]


Heading = text(60)


def optional_text(max_length: int):
    """`text: optional_text(N) = None` — maydon nomi `text` bo'lsa (`text(N) | None = None`
    sinf tanasida `text` ni avval `None` ga bog'laydi)."""
    return text(max_length) | None
