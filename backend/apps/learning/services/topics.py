"""Tugatilgan mavzular (kitob xaritasi)."""

from apps.content.models import PdfBookChapter
from apps.content.pdf_services import public_pdf_books

from ..models import TopicCompletion


def completed_ids(user, book_id) -> list:
    return list(
        TopicCompletion.objects.filter(user=user, chapter__book_id=book_id).values_list(
            "chapter_id", flat=True
        )
    )


def complete_topics(user, chapter_ids) -> None:
    """Idempotent: noma'lum yoki yashirin kitob mavzulari jim o'tkaziladi (mehmon birlashtiruvi)."""
    visible = PdfBookChapter.objects.filter(
        pk__in=chapter_ids, book__in=public_pdf_books()
    ).values_list("pk", flat=True)
    TopicCompletion.objects.bulk_create(
        [TopicCompletion(user=user, chapter_id=pk) for pk in visible], ignore_conflicts=True
    )
