"""Admin «Kitoblar → Analitika»: darsliklar (anonim ochilish/yuklab olish/bet sanagichlari,
o'quvchilar jarayoni, kontent holati, sinf × fan qamrovi) va Kutubxona. Faqat o'qiydi."""

from collections import defaultdict
from datetime import timedelta

from django.db.models import Count, Q, Sum

from apps.books.models import Book, Bookmark, UserBookProgress
from apps.content.models import PdfBook, PdfBookChapter, PdfBookStatus, Subject
from apps.learning.models import PdfBookmark, PdfReadProgress

from .models import BookDailyStat, PageDailyStat
from .services import local_today

PERIODS = (7, 30, 90)
DEFAULT_PERIOD = 30
TOP_BOOKS = 10
TOP_PAGES = 10
ATTENTION_LIMIT = 20
LIBRARY_TOP = 5
GRADES = range(1, 12)
# Kamchilik kodlari (`book_problems` tartibi bilan; OpenAPI'da `BookProblemEnum`).
PROBLEMS = (
    "no_file",
    "draft",
    "no_toc",
    "no_text_layer",
    "no_description",
    "download_disabled",
)


def book_problems(book: PdfBook, has_toc: bool) -> list[str]:
    """Darslikdagi kamchiliklar (tartib — muhimligi bo'yicha)."""
    problems = []
    if not book.file:
        problems.append("no_file")
    if book.status != PdfBookStatus.PUBLISHED:
        problems.append("draft")
    if book.file and not has_toc:
        problems.append("no_toc")
    if book.file and book.has_text_layer is False:
        problems.append("no_text_layer")
    if not book.description:
        problems.append("no_description")
    if not book.allow_download:
        problems.append("download_disabled")
    return problems


# Saytda ko'rinishga yoki o'quvchiga ta'sir qiladiganlar («e'tibor kerak» ro'yxati shular bo'yicha).
BLOCKING = {"no_file", "draft", "no_toc", "no_text_layer"}


def _book_row(book: PdfBook, **extra) -> dict:
    return {
        "id": book.pk,
        "slug": book.slug,
        "title": book.title,
        "grade": book.grade,
        "subject_title": book.subject.title,
        "status": book.status,
        **extra,
    }


def _coverage(books: list[PdfBook]) -> list[dict]:
    """Har sinf: shu sinfga belgilangan fanlar va ularning darsliklari (nashr qilingani bilan)."""
    counts: dict = defaultdict(lambda: {"books": 0, "published": 0})
    for book in books:
        row = counts[(book.grade, book.subject_id)]
        row["books"] += 1
        row["published"] += book.status == PdfBookStatus.PUBLISHED and bool(book.file)
    subjects = list(Subject.objects.order_by("order", "slug"))
    result = []
    for grade in GRADES:
        rows = [
            {
                "slug": subject.slug,
                "title": subject.title,
                **counts.get((grade, subject.pk), {"books": 0, "published": 0}),
            }
            for subject in subjects
            if grade in (subject.grades or []) or (grade, subject.pk) in counts
        ]
        result.append(
            {
                "grade": grade,
                "subjects": rows,
                "expected": len(rows),
                "covered": sum(1 for row in rows if row["published"]),
            }
        )
    return result


def _library(start) -> dict:
    books = Book.objects.select_related("book_type")
    total = books.count()
    by_type = (
        books.values("book_type_id", "book_type__name")
        .annotate(n=Count("id"), published=Count("id", filter=Q(is_published=True)))
        .order_by("-n", "book_type__name")
    )
    by_language = books.values("language").annotate(n=Count("id")).order_by("-n", "language")
    readers = dict(
        UserBookProgress.objects.values("book_id")
        .annotate(n=Count("user_id", distinct=True))
        .values_list("book_id", "n")
    )
    top_ids = sorted(readers, key=lambda pk: (-readers[pk], str(pk)))[:LIBRARY_TOP]
    top_books = {book.pk: book for book in books.filter(pk__in=top_ids)}
    return {
        "total": total,
        "published": books.filter(is_published=True).count(),
        "readers": UserBookProgress.objects.filter(updated_at__date__gte=start)
        .values("user_id")
        .distinct()
        .count(),
        "bookmarks": Bookmark.objects.count(),
        "by_type": [
            {
                "id": row["book_type_id"],
                "name": row["book_type__name"],
                "books": row["n"],
                "published": row["published"],
            }
            for row in by_type
        ],
        "by_language": [{"language": row["language"], "books": row["n"]} for row in by_language],
        "top": [
            {
                "id": pk,
                "title": top_books[pk].title,
                "author": top_books[pk].author,
                "readers": readers[pk],
            }
            for pk in top_ids
            if pk in top_books
        ],
    }


def dashboard(days: int = DEFAULT_PERIOD) -> dict:
    today = local_today()
    start = today - timedelta(days=days - 1)
    books = list(PdfBook.objects.select_related("subject"))
    by_id = {book.pk: book for book in books}
    with_toc = set(PdfBookChapter.objects.values_list("book_id", flat=True).distinct())

    stats = BookDailyStat.objects.filter(day__gte=start, day__lte=today)
    per_day = {
        row["day"]: row
        for row in stats.values("day").annotate(opens=Sum("opens"), downloads=Sum("downloads"))
    }
    per_book = {
        row["book_id"]: row
        for row in stats.values("book_id").annotate(opens=Sum("opens"), downloads=Sum("downloads"))
    }
    pages = PageDailyStat.objects.filter(day__gte=start, day__lte=today)
    page_views = pages.aggregate(n=Sum("views"))["n"] or 0
    top_pages = (
        pages.values("book_id", "page").annotate(views=Sum("views")).order_by("-views", "page")
    )[:TOP_PAGES]

    progress = PdfReadProgress.objects.filter(updated_at__date__gte=start)
    readers_by_book = dict(
        progress.values("pdf_book_id")
        .annotate(n=Count("user_id", distinct=True))
        .values_list("pdf_book_id", "n")
    )
    finished_by_book = dict(
        PdfReadProgress.objects.filter(read_at__date__gte=start)
        .values("pdf_book_id")
        .annotate(n=Count("id"))
        .values_list("pdf_book_id", "n")
    )

    problems = {book.pk: book_problems(book, book.pk in with_toc) for book in books}
    opens_of = lambda pk: (per_book.get(pk) or {}).get("opens") or 0  # noqa: E731

    by_grade = {grade: {"books": 0, "published": 0, "opens": 0} for grade in GRADES}
    by_subject: dict = defaultdict(lambda: {"books": 0, "opens": 0, "downloads": 0})
    for book in books:
        if book.grade in by_grade:
            by_grade[book.grade]["books"] += 1
            by_grade[book.grade]["published"] += book.status == PdfBookStatus.PUBLISHED
            by_grade[book.grade]["opens"] += opens_of(book.pk)
        row = by_subject[book.subject_id]
        row["subject"] = book.subject
        row["books"] += 1
        row["opens"] += opens_of(book.pk)
        row["downloads"] += (per_book.get(book.pk) or {}).get("downloads") or 0

    top_ids = sorted(
        (pk for pk in per_book if pk in by_id),
        key=lambda pk: (-opens_of(pk), -(per_book[pk]["downloads"] or 0), str(pk)),
    )[:TOP_BOOKS]
    attention = [
        book
        for book in sorted(books, key=lambda book: book.updated_at, reverse=True)
        if BLOCKING & set(problems[book.pk])
    ][:ATTENTION_LIMIT]

    published = [b for b in books if b.status == PdfBookStatus.PUBLISHED and b.file]
    ever_opened = set(
        BookDailyStat.objects.filter(opens__gt=0).values_list("book_id", flat=True).distinct()
    )
    return {
        "days": days,
        "totals": {
            "textbooks": len(books),
            "published": len(published),
            "draft": sum(book.status != PdfBookStatus.PUBLISHED for book in books),
            "pages": sum(book.page_count for book in published),
            "problems": sum(1 for pk in problems if BLOCKING & set(problems[pk])),
            "opens": sum(row["opens"] or 0 for row in per_book.values()),
            "downloads": sum(row["downloads"] or 0 for row in per_book.values()),
            "all_time_downloads": sum(book.download_count for book in books),
            "page_views": page_views,
            "readers": progress.values("user_id").distinct().count(),
            "finished": sum(finished_by_book.values()),
            "bookmarks": PdfBookmark.objects.count(),
            "never_opened": sum(1 for book in published if book.pk not in ever_opened),
        },
        "daily": [
            {
                "day": start + timedelta(days=i),
                "opens": (per_day.get(start + timedelta(days=i)) or {}).get("opens") or 0,
                "downloads": (per_day.get(start + timedelta(days=i)) or {}).get("downloads") or 0,
            }
            for i in range(days)
        ],
        "by_grade": [{"grade": grade, **row} for grade, row in by_grade.items()],
        "by_subject": [
            {
                "slug": row["subject"].slug,
                "title": row["subject"].title,
                "books": row["books"],
                "opens": row["opens"],
                "downloads": row["downloads"],
            }
            for row in sorted(
                by_subject.values(),
                key=lambda row: (-row["opens"], -row["books"], row["subject"].order),
            )
        ],
        "top_books": [
            _book_row(
                by_id[pk],
                opens=opens_of(pk),
                downloads=per_book[pk]["downloads"] or 0,
                readers=readers_by_book.get(pk, 0),
                finished=finished_by_book.get(pk, 0),
            )
            for pk in top_ids
        ],
        "top_pages": [
            {**_book_row(by_id[row["book_id"]]), "page": row["page"], "views": row["views"]}
            for row in top_pages
            if row["book_id"] in by_id
        ],
        "attention": [_book_row(book, problems=problems[book.pk]) for book in attention],
        "coverage": _coverage(books),
        "library": _library(start),
    }
