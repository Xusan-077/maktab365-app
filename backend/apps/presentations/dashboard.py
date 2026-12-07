"""Admin «Taqdimotlar → Analitika»: kontent holati, ochilishlar (anonim kunlik sanagich) va
darsliklar mundarijasi bo'yicha qamrov. Faqat o'qiydi."""

from collections import defaultdict
from datetime import timedelta

from django.db.models import Count, Sum

from apps.analytics.services import local_today
from apps.content.models import PdfBook, PdfBookChapter, Subject

from . import services
from .models import (
    Presentation,
    PresentationDailyStat,
    PresentationProgress,
    RenderStatus,
    Source,
    Status,
)

PERIODS = (7, 30, 90)
DEFAULT_PERIOD = 30
TOP_LIMIT = 10
ATTENTION_LIMIT = 20
GRADES = range(1, 12)


def file_problem(presentation: Presentation) -> str | None:
    """Saytda ko'rinishga to'sqinlik qiladigan muammo kodi (yo'q bo'lsa `None`)."""
    if presentation.render_status == RenderStatus.FAILED:
        return "render_failed"
    if presentation.render_status in (RenderStatus.QUEUED, RenderStatus.PROCESSING):
        return None
    if presentation.source == Source.PDF and not presentation.page_count:
        return "no_file"
    if presentation.source == Source.JSON and not (
        presentation.pdf_file and presentation.page_count
    ):
        return "no_file"
    if presentation.source == Source.HTML and not presentation.html_file:
        return "no_file"
    if presentation.source == Source.TEMPLATE and not presentation.slides:
        return "no_file"
    return None


def _row(presentation: Presentation, titles: dict, opens: int, learners: int) -> dict:
    chapter = presentation.chapter
    book = chapter.book if chapter else None
    return {
        "id": presentation.pk,
        "title": presentation.title or presentation.topic,
        "topic": presentation.topic or presentation.title,
        "source": presentation.source,
        "pptx": bool(presentation.pptx_template_id),
        "status": presentation.status,
        "grade": presentation.grade,
        "subject": presentation.subject_slug or None,
        "subject_title": titles.get(presentation.subject_slug),
        "book_title": book.title if book else None,
        "chapter_id": chapter.pk if chapter else None,
        "book_id": book.pk if book else None,
        "opens": opens,
        "learners": learners,
    }


def _coverage(presentations: list[Presentation]) -> list[dict]:
    """Mundarijasi bor har bir darslik: mavzular soni va taqdimoti borlari (har qanday holat)."""
    chapters = dict(
        PdfBookChapter.objects.values("book_id").annotate(n=Count("id")).values_list("book_id", "n")
    )
    covered: dict = defaultdict(set)
    published: dict = defaultdict(set)
    for presentation in presentations:
        if presentation.chapter_id is None:
            continue
        book_id = presentation.chapter.book_id
        covered[book_id].add(presentation.chapter_id)
        if presentation.status == Status.PUBLISHED:
            published[book_id].add(presentation.chapter_id)
    books = (
        PdfBook.objects.filter(pk__in=chapters)
        .select_related("subject")
        .order_by("grade", "subject__order", "subject__slug", "slug")
    )
    grades: dict[int, list[dict]] = defaultdict(list)
    for book in books:
        grades[book.grade].append(
            {
                "id": book.pk,
                "title": book.title,
                "subject_title": book.subject.title,
                "status": book.status,
                "chapters": chapters[book.pk],
                "covered": len(covered[book.pk]),
                "published": len(published[book.pk]),
            }
        )
    return [
        {
            "grade": grade,
            "chapters": sum(book["chapters"] for book in books_),
            "covered": sum(book["covered"] for book in books_),
            "books": books_,
        }
        for grade, books_ in sorted(grades.items())
    ]


def dashboard(days: int = DEFAULT_PERIOD) -> dict:
    """Oxirgi `days` kun (bugun bilan) ochilishlari va butun kontent holati."""
    today = local_today()
    start = today - timedelta(days=days - 1)
    presentations = list(Presentation.objects.select_related("chapter__book"))
    titles = dict(Subject.objects.values_list("slug", "title"))
    subject_order = dict(Subject.objects.values_list("slug", "order"))

    stats = PresentationDailyStat.objects.filter(day__gte=start, day__lte=today)
    per_day = dict(stats.values("day").annotate(n=Sum("opens")).values_list("day", "n"))
    opens = dict(
        stats.values("presentation_id").annotate(n=Sum("opens")).values_list("presentation_id", "n")
    )
    all_time = dict(
        PresentationDailyStat.objects.values("presentation_id")
        .annotate(n=Sum("opens"))
        .values_list("presentation_id", "n")
    )
    learners = dict(
        PresentationProgress.objects.values("presentation_id")
        .annotate(n=Count("user_id", distinct=True))
        .values_list("presentation_id", "n")
    )
    active_learners = (
        PresentationProgress.objects.filter(updated_at__date__gte=start)
        .values("user_id")
        .distinct()
        .count()
    )
    visible = set(services.public_presentations().values_list("pk", flat=True))

    problems = {p.pk: file_problem(p) for p in presentations}
    source_key = {p.pk: ("pptx" if p.pptx_template_id else p.source) for p in presentations}

    by_subject: dict = defaultdict(lambda: {"presentations": 0, "published": 0, "opens": 0})
    by_grade = {grade: {"presentations": 0, "opens": 0} for grade in GRADES}
    by_source: dict = defaultdict(lambda: {"presentations": 0, "opens": 0})
    for p in presentations:
        count = opens.get(p.pk, 0)
        row = by_subject[p.subject_slug or None]
        row["presentations"] += 1
        row["published"] += p.status == Status.PUBLISHED
        row["opens"] += count
        if p.grade in by_grade:
            by_grade[p.grade]["presentations"] += 1
            by_grade[p.grade]["opens"] += count
        by_source[source_key[p.pk]]["presentations"] += 1
        by_source[source_key[p.pk]]["opens"] += count

    by_id = {p.pk: p for p in presentations}
    top_ids = sorted(opens, key=lambda pk: (-opens[pk], str(pk)))[:TOP_LIMIT]
    attention = [
        p
        for p in sorted(presentations, key=lambda p: p.updated_at, reverse=True)
        if problems[p.pk] or p.status != Status.PUBLISHED
    ][:ATTENTION_LIMIT]

    return {
        "days": days,
        "totals": {
            "presentations": len(presentations),
            "published": sum(p.status == Status.PUBLISHED for p in presentations),
            "draft": sum(p.status != Status.PUBLISHED for p in presentations),
            "visible": len(visible),
            "textbook": sum(p.chapter_id is not None for p in presentations),
            "free": sum(p.chapter_id is None for p in presentations),
            "problems": sum(1 for code in problems.values() if code),
            "opens": sum(opens.values()),
            "all_time_opens": sum(all_time.values()),
            "opened_presentations": len(opens),
            "learners": active_learners,
            "never_opened": sum(1 for pk in visible if not all_time.get(pk)),
        },
        "daily": [
            {"day": start + timedelta(days=i), "opens": per_day.get(start + timedelta(days=i), 0)}
            for i in range(days)
        ],
        "by_source": [
            {"source": key, **value}
            for key, value in sorted(by_source.items(), key=lambda item: -item[1]["presentations"])
        ],
        "by_subject": [
            {"slug": slug, "title": titles.get(slug) if slug else None, **value}
            for slug, value in sorted(
                by_subject.items(),
                key=lambda item: (
                    -item[1]["presentations"],
                    subject_order.get(item[0], 10**6),
                    item[0] or "",
                ),
            )
        ],
        "by_grade": [{"grade": grade, **value} for grade, value in by_grade.items()],
        "top": [
            _row(by_id[pk], titles, opens[pk], learners.get(pk, 0)) for pk in top_ids if pk in by_id
        ],
        "attention": [
            {
                **_row(p, titles, opens.get(p.pk, 0), learners.get(p.pk, 0)),
                "problem": problems[p.pk] or "draft",
            }
            for p in attention
        ],
        "coverage": _coverage(presentations),
    }
