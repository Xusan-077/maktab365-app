"""Admin «O'yinlar» dashboard'i: o'ynalish statistikasi va savollar qamrovi.

Statistika `GameSession` dan (o'yin faqat kirgan foydalanuvchida yoziladi — mehmon o'yinlari
hisobga kirmaydi). Qamrov: har sinf → darslik (yoki erkin mavzular) → mavzu bo'yicha savollar,
faol savollar va «to'liq emas» savollar (variantlar soni 4 emas, to'g'ri javob 1 ta emas yoki
savol/variant matni bo'sh).
"""

from collections import defaultdict
from datetime import timedelta
from zoneinfo import ZoneInfo

from django.conf import settings
from django.db.models import Avg, Count, Exists, F, OuterRef, Q
from django.db.models.functions import Coalesce, TruncDate
from django.utils import timezone

from apps.content.models import PdfBook, PdfBookChapter, Subject

from .models import OPTIONS_PER_QUESTION, GameSession, GameTopic, Option, Question, TopicKind

PERIODS = (7, 30, 90)
DEFAULT_PERIOD = 30
TOP_TOPICS = 10


def _incomplete_questions():
    """To'liq bo'lmagan savollar: variantlar 4 emas, to'g'ri javob 1 emas yoki matn bo'sh."""
    empty_option = Option.objects.filter(question=OuterRef("pk")).filter(
        Q(text__uz="") | Q(text__uz__isnull=True)
    )
    return (
        Question.objects.annotate(
            option_total=Count("options", distinct=True),
            correct_total=Count("options", filter=Q(options__is_correct=True), distinct=True),
            has_empty_option=Exists(empty_option),
        )
        .filter(
            ~Q(option_total=OPTIONS_PER_QUESTION)
            | ~Q(correct_total=1)
            | Q(has_empty_option=True)
            | Q(text__uz="")
            | Q(text__uz__isnull=True)
        )
        .values("pk")
    )


def _activity(days: int) -> dict:
    local = ZoneInfo(settings.LOCAL_TIME_ZONE)
    today = timezone.now().astimezone(local).date()
    first = today - timedelta(days=days - 1)
    sessions = (
        GameSession.objects.filter(started_at__date__gte=first - timedelta(days=1))
        .annotate(day=TruncDate("started_at", tzinfo=local))
        .filter(day__gte=first)
    )

    totals = sessions.aggregate(
        sessions=Count("pk"),
        finished=Count("pk", filter=Q(finished_at__isnull=False)),
        players=Count("user", distinct=True),
        avg_duration=Avg("duration_seconds", filter=Q(duration_seconds__isnull=False)),
    )

    per_day = {
        row["day"]: row
        for row in sessions.values("day").annotate(
            sessions=Count("pk"), finished=Count("pk", filter=Q(finished_at__isnull=False))
        )
    }
    daily = [
        {
            "day": day,
            "sessions": per_day.get(day, {}).get("sessions", 0),
            "finished": per_day.get(day, {}).get("finished", 0),
        }
        for day in (first + timedelta(days=n) for n in range(days))
    ]

    by_game = list(
        sessions.values("game_type")
        .annotate(sessions=Count("pk"))
        .order_by("-sessions", "game_type")
    )

    topical = sessions.annotate(
        topic_grade=Coalesce(F("topic__chapter__book__grade"), F("topic__grade")),
        topic_subject=Coalesce(F("topic__chapter__book__subject_id"), F("topic__subject_id")),
    )
    grade_counts = {
        row["topic_grade"]: row["sessions"]
        for row in topical.values("topic_grade").annotate(sessions=Count("pk"))
    }
    by_grade = [{"grade": grade, "sessions": grade_counts.get(grade, 0)} for grade in range(1, 12)]

    subject_counts = {
        row["topic_subject"]: row["sessions"]
        for row in topical.values("topic_subject").annotate(sessions=Count("pk"))
    }
    subjects = Subject.objects.in_bulk([pk for pk in subject_counts if pk is not None])
    by_subject = [
        {
            "slug": subjects[pk].slug if pk is not None else None,
            "title": subjects[pk].title if pk is not None else None,
            "sessions": count,
        }
        for pk, count in subject_counts.items()
        if pk is None or pk in subjects
    ]
    by_subject.sort(key=lambda row: (-row["sessions"], row["slug"] or "~"))

    top = list(
        sessions.filter(topic__isnull=False)
        .values("topic")
        .annotate(sessions=Count("pk"))
        .order_by("-sessions")[:TOP_TOPICS]
    )
    topics = GameTopic.objects.select_related("chapter__book__subject", "subject").in_bulk(
        [row["topic"] for row in top]
    )
    top_topics = [
        {
            "id": row["topic"],
            "title": topics[row["topic"]].display_title,
            "grade": topics[row["topic"]].display_grade,
            "subject": (
                topics[row["topic"]].display_subject.title
                if topics[row["topic"]].display_subject
                else None
            ),
            "sessions": row["sessions"],
        }
        for row in top
        if row["topic"] in topics
    ]

    return {
        "totals": {
            "sessions": totals["sessions"],
            "finished": totals["finished"],
            "players": totals["players"],
            "avg_duration_seconds": (
                round(totals["avg_duration"]) if totals["avg_duration"] is not None else None
            ),
        },
        "daily": daily,
        "by_game": by_game,
        "by_subject": by_subject,
        "by_grade": by_grade,
        "top_topics": top_topics,
    }


def _topic_rows(days: int):
    """Mavzular: savollar, faol, to'liq emas, davrdagi o'yinlar va o'ynalishi (tartiblangan)."""
    since = timezone.now() - timedelta(days=days)
    incomplete = _incomplete_questions()
    public_book = PdfBook.objects.published().filter(pk=OuterRef("chapter__book_id"))
    return (
        GameTopic.objects.select_related("chapter__book__subject", "subject")
        .annotate(
            question_total=Count("questions", distinct=True),
            active_total=Count("questions", filter=Q(questions__is_active=True), distinct=True),
            incomplete_total=Count("questions", filter=Q(questions__in=incomplete), distinct=True),
            played=Count(
                "game_sessions", filter=Q(game_sessions__started_at__gte=since), distinct=True
            ),
            book_public=Exists(public_book),
            sort_grade=Coalesce(F("chapter__book__grade"), F("grade")),
        )
        .order_by(
            "sort_grade",
            "chapter__book__subject__order",
            "chapter__book_id",
            "chapter__order",
            "chapter__page",
            "title",
        )
    )


def _topic_row(topic, min_questions: int, level: int = 0) -> dict:
    visible = topic.book_public if topic.chapter_id else topic.is_active
    return {
        "id": topic.pk,
        "title": topic.display_title,
        "kind": topic.kind,
        "level": level,
        "has_topic": True,
        "page": None,
        "end_page": None,
        "questions": topic.question_total,
        "active_questions": topic.active_total,
        "incomplete_questions": topic.incomplete_total,
        "playable": visible and topic.active_total >= min_questions,
        "sessions": topic.played,
    }


def _has_problem(row: dict) -> bool:
    """Savoli bor, lekin o'ynalmaydi yoki to'liq bo'lmagan savoli bor (savolsiz — o'yini yo'q)."""
    return row["questions"] > 0 and (not row["playable"] or row["incomplete_questions"] > 0)


def _book_summary(book_id, title, subject, chapters: int) -> dict:
    return {
        "id": book_id,
        "title": title,
        "subject": subject,
        "chapters": chapters,
        "covered_chapters": 0,
        "topics": 0,
        "playable_topics": 0,
        "problem_topics": 0,
        "questions": 0,
        "incomplete_questions": 0,
        "sessions": 0,
    }


def _coverage(days: int) -> dict:
    """Sinf → darslik (erkin — `book: null`): yig'ma sonlar (mavzular — `coverage_topics`).

    Mundarijasi bor har bir darslik ko'rsatiladi (o'yin mavzusi bo'lmasa ham): `chapters` —
    darslikdagi mavzular (bo'limlar), `covered_chapters` — savoli bor mavzular (erkinlarda ham).
    """
    min_questions = settings.GAMES_MIN_QUESTIONS
    grades: dict[int, dict] = {}
    books: dict[tuple, dict] = {}
    book_rows = (
        PdfBook.objects.annotate(chapter_total=Count("chapters"))
        .filter(chapter_total__gt=0)
        .select_related("subject")
        .order_by("grade", "subject__order", "pk")
    )
    for book in book_rows:
        group = grades.setdefault(book.grade, {"grade": book.grade, "books": []})
        books[(book.grade, book.pk)] = _book_summary(
            book.pk, book.title, book.subject.title, book.chapter_total
        )
        group["books"].append(books[(book.grade, book.pk)])

    totals = defaultdict(int)
    for topic in _topic_rows(days):
        grade = topic.sort_grade
        book = topic.book
        row = _topic_row(topic, min_questions)
        group = grades.setdefault(grade, {"grade": grade, "books": []})
        key = (grade, book.pk if book else None)
        if key not in books:
            subject = topic.display_subject
            books[key] = _book_summary(
                book.pk if book else None,
                book.title if book else None,
                subject.title if subject else None,
                0,
            )
            group["books"].append(books[key])
        summary = books[key]
        summary["covered_chapters"] += int(row["questions"] > 0)
        summary["topics"] += 1
        summary["playable_topics"] += int(row["playable"])
        summary["problem_topics"] += int(_has_problem(row))
        summary["questions"] += row["questions"]
        summary["incomplete_questions"] += row["incomplete_questions"]
        summary["sessions"] += row["sessions"]
        totals["topics"] += 1
        totals["playable_topics"] += int(row["playable"])
        totals["questions"] += row["questions"]
        totals["active_questions"] += row["active_questions"]
        totals["incomplete_questions"] += row["incomplete_questions"]

    return {
        "coverage": [grades[grade] for grade in sorted(grades)],
        "content": {
            key: totals[key]
            for key in (
                "topics",
                "playable_topics",
                "questions",
                "active_questions",
                "incomplete_questions",
            )
        },
    }


def _chapter_tree(book_id) -> list[tuple[PdfBookChapter, int]]:
    """Darslik mundarijasi daraxt tartibida: (bo'lim, daraja) — bob, keyin uning bo'limlari."""
    chapters = list(PdfBookChapter.objects.filter(book_id=book_id).order_by("order", "page"))
    children = defaultdict(list)
    for chapter in chapters:
        children[chapter.parent_id].append(chapter)
    ordered: list[tuple[PdfBookChapter, int]] = []

    def walk(parent_id, level):
        for chapter in children.get(parent_id, []):
            ordered.append((chapter, level))
            walk(chapter.pk, level + 1)

    walk(None, 0)
    seen = {chapter.pk for chapter, _ in ordered}
    # Ota-onasi topilmagan bo'limlar (buzilgan daraxt) oxirida.
    ordered += [(chapter, 0) for chapter in chapters if chapter.pk not in seen]
    return ordered


def _empty_chapter_row(chapter: PdfBookChapter, level: int) -> dict:
    """O'yin mavzusi hali qo'shilmagan darslik bo'limi (id — bo'lim id'si, pk'lar bir xil)."""
    return {
        "id": chapter.pk,
        "title": chapter.title,
        "kind": TopicKind.TEXTBOOK,
        "level": level,
        "has_topic": False,
        "page": None,
        "end_page": None,
        "questions": 0,
        "active_questions": 0,
        "incomplete_questions": 0,
        "playable": False,
        "sessions": 0,
    }


def _page_ranges(tree: list[tuple[PdfBookChapter, int]], page_count: int) -> list[tuple[int, int]]:
    """Har bo'limning betlari: boshi — o'z beti, oxiri — keyingi shu yoki yuqoriroq darajali
    bo'lim betidan bittasi oldin (bob o'z bo'limlarini qamraydi); oxirgisi — kitob oxirigacha.
    Oxiri boshidan kichik bo'lmaydi (keyingi mavzu shu betda boshlansa — bitta bet)."""
    ranges = []
    for index, (chapter, level) in enumerate(tree):
        following = next(
            (other.page for other, depth in tree[index + 1 :] if depth <= level),
            None,
        )
        end = following - 1 if following is not None else max(page_count, chapter.page)
        ranges.append((chapter.page, max(end, chapter.page)))
    return ranges


def coverage_topics(days: int, grade: int, book_id=None) -> list[dict]:
    """Bitta darslik (yoki sinfning erkin mavzulari — `book_id=None`) mavzulari.

    Darslik uchun mundarijadagi **barcha** bo'limlar qaytadi (o'yin mavzusi yo'qlari — 0 savol),
    har biri betlari bilan (`page`–`end_page`, admin modalda faqat shu betlarni ochadi).
    """
    if days not in PERIODS:
        days = DEFAULT_PERIOD
    topics = _topic_rows(days)
    min_questions = settings.GAMES_MIN_QUESTIONS
    if book_id is None:
        topics = topics.filter(chapter__isnull=True, grade=grade)
        return [_topic_row(topic, min_questions) for topic in topics]
    book = PdfBook.objects.filter(pk=book_id, grade=grade).only("page_count").first()
    if book is None:
        return []
    by_chapter = {topic.chapter_id: topic for topic in topics.filter(chapter__book_id=book_id)}
    tree = _chapter_tree(book_id)
    rows = []
    for (chapter, level), (page, end_page) in zip(
        tree, _page_ranges(tree, book.page_count), strict=True
    ):
        row = (
            _topic_row(by_chapter[chapter.pk], min_questions, level)
            if chapter.pk in by_chapter
            else _empty_chapter_row(chapter, level)
        )
        rows.append({**row, "page": page, "end_page": end_page})
    return rows


def dashboard(days: int = DEFAULT_PERIOD) -> dict:
    if days not in PERIODS:
        days = DEFAULT_PERIOD
    activity = _activity(days)
    coverage = _coverage(days)
    return {
        "days": days,
        "min_questions": settings.GAMES_MIN_QUESTIONS,
        **activity,
        "totals": {**activity["totals"], **coverage["content"]},
        "coverage": coverage["coverage"],
    }
