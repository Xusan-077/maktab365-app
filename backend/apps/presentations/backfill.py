"""Eski (mundarijaga bog'langan) taqdimotlardan yangi maydonlarni to'ldirish (migratsiya 0006).

`manage.py presentations_backfill_report` xuddi shu mantiq bilan **hech narsa yozmasdan** hisobot
beradi (production'da 0006 dan oldin ishlatiladi: faqat mavjud ustunlarni o'qiydi).
"""

from collections import Counter
from typing import NamedTuple

MAX_TOPIC = 200


class Backfill(NamedTuple):
    topic: str
    subject_slug: str
    grade: int | None


def backfill_values(
    chapter_title: str | None, subject_slug: str | None, book_grade: int | None
) -> Backfill:
    """Bo'sh qiymat — admin keyin to'ldiradi (`grade=None`: mavjud qiymat saqlanadi)."""
    return Backfill(
        topic=(chapter_title or "")[:MAX_TOPIC],
        subject_slug=subject_slug or "",
        grade=book_grade,
    )


def report(rows) -> dict:
    """`rows`: (source, chapter_title, subject_slug, book_grade) kortejlari."""
    by_source: Counter = Counter()
    filled: Counter = Counter()
    blank_fields: Counter = Counter()
    for source, chapter_title, subject_slug, book_grade in rows:
        by_source[source] += 1
        values = backfill_values(chapter_title, subject_slug, book_grade)
        missing = [
            name
            for name, value in (("topic", values.topic), ("subject", values.subject_slug))
            if not value
        ]
        if book_grade is None:
            missing.append("grade")
        if missing:
            for name in missing:
                blank_fields[(source, name)] += 1
        else:
            filled[source] += 1
    return {"by_source": by_source, "filled": filled, "blank_fields": blank_fields}
