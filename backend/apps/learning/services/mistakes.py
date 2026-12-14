"""«Mening xatolarim»: xato javob berilgan savollar va ular ustida ishlash (jonsiz).

Savol ro'yxatga `award` da tushadi (test yoki mashqda xato javob) va to'g'ri topilganda chiqadi.
"""

from django.db import transaction
from rest_framework.exceptions import NotFound, ValidationError

from apps.content.pdf_services import public_pdf_books
from apps.games.models import Question

from ..models import QuestionProgress
from .quiz import award, total_xp

PRACTICE_SIZE = 10


def _mistakes(user):
    """Hali ko'rsatsa bo'ladigan xatolar: savol faol, kitobi nashr qilingan."""
    return QuestionProgress.objects.filter(
        user=user,
        mistake_at__isnull=False,
        question__is_active=True,
        question__topic__chapter__book__in=public_pdf_books(),
    ).order_by("mistake_at", "pk")


def summary(user) -> dict:
    """Fan → mavzu bo'yicha sanoq (fanlar tartibida, mavzular sinf va bet bo'yicha)."""
    rows = _mistakes(user).select_related("question__topic__chapter__book__subject")
    subjects: dict = {}
    for row in rows:
        chapter = row.question.topic.chapter
        subject = chapter.book.subject
        entry = subjects.setdefault(subject.pk, {"subject": subject, "topics": {}})
        topic = entry["topics"].setdefault(chapter.pk, {"chapter": chapter, "count": 0})
        topic["count"] += 1
    result = []
    for entry in sorted(subjects.values(), key=lambda e: (e["subject"].order, e["subject"].slug)):
        topics = sorted(
            entry["topics"].values(),
            key=lambda t: (t["chapter"].book.grade, t["chapter"].page, str(t["chapter"].pk)),
        )
        result.append(
            {
                "slug": entry["subject"].slug,
                "title": entry["subject"].title,
                "count": sum(t["count"] for t in topics),
                "topics": [
                    {
                        "chapter_id": t["chapter"].pk,
                        "title": t["chapter"].title,
                        "grade": t["chapter"].book.grade,
                        "count": t["count"],
                    }
                    for t in topics
                ],
            }
        )
    return {"total": sum(s["count"] for s in result), "subjects": result}


def practice_questions(user, subject: str = "", chapter_id=None) -> list[Question]:
    """Eng eski xatolardan ko'pi bilan `PRACTICE_SIZE` ta."""
    rows = _mistakes(user)
    if subject:
        rows = rows.filter(question__topic__chapter__book__subject__slug=subject)
    if chapter_id:
        rows = rows.filter(question__topic__chapter_id=chapter_id)
    ids = list(rows.values_list("question_id", flat=True)[:PRACTICE_SIZE])
    by_id = {q.pk: q for q in Question.objects.filter(pk__in=ids).prefetch_related("options")}
    return [by_id[pk] for pk in ids]


@transaction.atomic
def answer(user, question_id, option_id) -> dict:
    """Ro'yxatdagi savolga javob. Ro'yxatdan chiqqan savolda (takror so'rov) o'zgarish yo'q."""
    progress = (
        QuestionProgress.objects.select_for_update()
        .filter(user=user, question_id=question_id)
        .first()
    )
    question = progress and (
        Question.objects.filter(
            pk=question_id,
            is_active=True,
            topic__chapter__book__in=public_pdf_books(),
        )
        .prefetch_related("options")
        .first()
    )
    if question is None:
        raise NotFound("Question not found.")
    options = {option.pk: option.is_correct for option in question.options.all()}
    if option_id not in options:
        raise ValidationError({"option_id": ["invalid_option"]})
    correct = options[option_id]
    xp = award(user, question, correct) if progress.mistake_at else 0
    return {
        "correct": correct,
        "correct_option_id": next(pk for pk, right in options.items() if right),
        "xp": xp,
        "total_xp": total_xp(user),
        "remaining": _mistakes(user).count(),
    }
