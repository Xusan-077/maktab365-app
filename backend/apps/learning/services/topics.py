"""O'quvchining mavzulardagi holati: o'qilgan vaqt va eng yaxshi test natijasi."""

from django.db.models import Q
from django.utils import timezone

from apps.content.models import PdfBookChapter
from apps.content.pdf_services import public_pdf_books

from ..models import TopicProgress


def book_progress(user, book_id):
    return TopicProgress.objects.filter(user=user, chapter__book_id=book_id).order_by("chapter_id")


def visible_chapters(chapter_ids):
    return PdfBookChapter.objects.filter(
        pk__in=chapter_ids, book__in=public_pdf_books()
    ).values_list("pk", flat=True)


def complete_topics(user, chapter_ids) -> None:
    """Idempotent: noma'lum yoki yashirin kitob mavzulari jim o'tkaziladi (mehmon birlashtiruvi)."""
    visible = list(visible_chapters(chapter_ids))
    now = timezone.now()
    TopicProgress.objects.bulk_create(
        [TopicProgress(user=user, chapter_id=pk) for pk in visible], ignore_conflicts=True
    )
    TopicProgress.objects.filter(user=user, chapter_id__in=visible, read_at__isnull=True).update(
        read_at=now
    )


def record_test(user, chapter_id, score: int) -> None:
    """Faqat eng yaxshi natija saqlanadi; yashirin yoki noma'lum mavzu jim o'tkaziladi."""
    if not visible_chapters([chapter_id]).exists():
        return
    TopicProgress.objects.get_or_create(user=user, chapter_id=chapter_id)
    TopicProgress.objects.filter(user=user, chapter_id=chapter_id).filter(
        Q(best_score__isnull=True) | Q(best_score__lt=score)
    ).update(best_score=score, tested_at=timezone.now())
