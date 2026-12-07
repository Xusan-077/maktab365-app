"""Admin bosh sahifasi («Umumiy ko'rinish»): butun platforma bo'yicha asosiy ko'rsatkichlar,
kunlik faollik (darsliklar, taqdimotlar, o'yinlar, ro'yxatdan o'tish), kontent tayyorligi,
foydalanuvchilar va fanlar bo'yicha faollik. Faqat o'qiydi."""

from collections import defaultdict
from datetime import timedelta
from zoneinfo import ZoneInfo

from django.conf import settings
from django.db.models import Count, Q, Sum
from django.db.models.functions import Coalesce, TruncDate
from django.utils import timezone

from apps.accounts.models import Role, User
from apps.books.models import Book
from apps.content.models import PdfBook, PdfBookChapter, PdfBookStatus, Subject
from apps.games.models import GameSession, GameTopic, Question
from apps.games.services import playable_topics
from apps.learning.models import PdfReadProgress
from apps.presentations.models import Presentation, PresentationDailyStat, PresentationProgress
from apps.presentations.services import public_presentations
from apps.support.models import Status as SupportStatus
from apps.support.models import SupportMessage

from .models import BookDailyStat, PageDailyStat
from .services import local_today

PERIODS = (7, 30, 90)
DEFAULT_PERIOD = 30
TOP_SUBJECTS = 8
# Kunlik qatorlar (frontend diagrammasi seriyalari shu tartibda).
SERIES = ("book_opens", "deck_opens", "game_sessions", "downloads", "signups")
# Kontent bo'limlari (OpenAPI'da `OverviewSectionEnum`).
SECTIONS = ("textbooks", "library", "presentations", "games")


def _window(days: int):
    today = local_today()
    start = today - timedelta(days=days - 1)
    return start, today


def _per_day_stats(model, field: str, start, end) -> dict:
    return dict(
        model.objects.filter(day__gte=start, day__lte=end)
        .values("day")
        .annotate(n=Sum(field))
        .values_list("day", "n")
    )


def _per_day_dt(queryset, field: str, start, end) -> dict:
    local = ZoneInfo(settings.LOCAL_TIME_ZONE)
    return dict(
        queryset.annotate(day=TruncDate(field, tzinfo=local))
        .filter(day__gte=start, day__lte=end)
        .values("day")
        .annotate(n=Count("pk"))
        .values_list("day", "n")
    )


def _activity(start, end) -> dict[str, dict]:
    """Seriya → {kun: son} (`start`..`end`, mahalliy kun)."""
    return {
        "book_opens": _per_day_stats(BookDailyStat, "opens", start, end),
        "downloads": _per_day_stats(BookDailyStat, "downloads", start, end),
        "deck_opens": _per_day_stats(PresentationDailyStat, "opens", start, end),
        "game_sessions": _per_day_dt(GameSession.objects.all(), "started_at", start, end),
        "signups": _per_day_dt(User.objects.all(), "date_joined", start, end),
    }


def _sum(series: dict[str, dict]) -> dict:
    return {key: sum(v or 0 for v in values.values()) for key, values in series.items()}


def _active_learners(start) -> int:
    since = timezone.now() - timedelta(days=(local_today() - start).days + 1)
    ids = set(
        PdfReadProgress.objects.filter(updated_at__gte=since).values_list("user_id", flat=True)
    )
    ids |= set(
        PresentationProgress.objects.filter(updated_at__gte=since).values_list("user_id", flat=True)
    )
    ids |= set(GameSession.objects.filter(started_at__gte=since).values_list("user_id", flat=True))
    return len(ids)


def _content() -> list[dict]:
    """Har bo'lim: saytda tayyor, qoralama/yashirin, kamchilikli (saytda bor, lekin chala)."""
    books = PdfBook.objects.all()
    with_toc = PdfBookChapter.objects.values("book_id")
    published = books.filter(status=PdfBookStatus.PUBLISHED).exclude(file="")
    textbooks_problems = published.filter(Q(has_text_layer=False) | ~Q(pk__in=with_toc)).count()

    library = Book.objects.all()
    library_ready = library.filter(is_published=True).count()

    decks = Presentation.objects.all()
    decks_ready = public_presentations().count()
    decks_failed = decks.filter(render_status="failed").count()

    topics = GameTopic.objects.all()
    topics_ready = playable_topics().count()
    topics_partial = (
        topics.annotate(n=Count("questions", filter=Q(questions__is_active=True)))
        .filter(n__gt=0, n__lt=settings.GAMES_MIN_QUESTIONS)
        .count()
    )
    rows = [
        ("textbooks", books.count(), published.count() - textbooks_problems, textbooks_problems),
        ("library", library.count(), library_ready, 0),
        ("presentations", decks.count(), decks_ready, decks_failed),
        ("games", topics.count(), topics_ready, topics_partial),
    ]
    return [
        {
            "key": key,
            "total": total,
            "ready": ready,
            "problems": problems,
            "draft": max(0, total - ready - problems),
        }
        for key, total, ready, problems in rows
    ]


def _subjects(start, end) -> list[dict]:
    """Fanlar bo'yicha davrdagi faollik (darslik ochilishi, taqdimot ochilishi, o'yinlar)."""
    rows: dict = defaultdict(lambda: {"book_opens": 0, "deck_opens": 0, "game_sessions": 0})
    for slug, n in (
        BookDailyStat.objects.filter(day__gte=start, day__lte=end)
        .values("book__subject__slug")
        .annotate(n=Sum("opens"))
        .values_list("book__subject__slug", "n")
    ):
        rows[slug]["book_opens"] += n or 0
    for slug, n in (
        PresentationDailyStat.objects.filter(day__gte=start, day__lte=end)
        .values("presentation__subject_slug")
        .annotate(n=Sum("opens"))
        .values_list("presentation__subject_slug", "n")
    ):
        rows[slug]["deck_opens"] += n or 0
    since = timezone.now() - timedelta(days=(end - start).days + 1)
    for slug, n in (
        GameSession.objects.filter(started_at__gte=since, topic__isnull=False)
        .annotate(slug=Coalesce("topic__chapter__book__subject__slug", "topic__subject__slug"))
        .values("slug")
        .annotate(n=Count("pk"))
        .values_list("slug", "n")
    ):
        rows[slug]["game_sessions"] += n
    titles = dict(Subject.objects.values_list("slug", "title"))
    result = [
        {"slug": slug, "title": titles.get(slug), **counts, "total": sum(counts.values())}
        for slug, counts in rows.items()
        if slug and sum(counts.values()) > 0
    ]
    result.sort(key=lambda row: (-row["total"], row["slug"]))
    return result[:TOP_SUBJECTS]


def overview(days: int = DEFAULT_PERIOD) -> dict:
    start, end = _window(days)
    series = _activity(start, end)
    prev = _activity(start - timedelta(days=days), start - timedelta(days=1))
    users = User.objects.filter(is_active=True)
    by_role = dict(users.values("role").annotate(n=Count("pk")).values_list("role", "n"))
    page_views = (
        PageDailyStat.objects.filter(day__gte=start, day__lte=end).aggregate(n=Sum("views"))["n"]
        or 0
    )
    return {
        "days": days,
        "totals": {
            "users": users.count(),
            "students": by_role.get(Role.STUDENT, 0),
            "teachers": by_role.get(Role.TEACHER, 0),
            "staff": by_role.get(Role.EDITOR, 0) + by_role.get(Role.ADMIN, 0),
            "active_learners": _active_learners(start),
            "subjects": Subject.objects.count(),
            "questions": Question.objects.filter(is_active=True).count(),
            "page_views": page_views,
            "new_messages": SupportMessage.objects.filter(status=SupportStatus.NEW).count(),
        },
        "period": _sum(series),
        "previous": _sum(prev),
        "daily": [
            {
                "day": start + timedelta(days=i),
                **{key: series[key].get(start + timedelta(days=i)) or 0 for key in SERIES},
            }
            for i in range(days)
        ],
        "content": _content(),
        "subjects": _subjects(start, end),
    }
