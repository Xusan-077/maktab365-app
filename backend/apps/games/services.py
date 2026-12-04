"""O'yinlar mantiqi: mavzular, tasodifiy savollar, javob tokeni va o'yin statistikasi."""

import random
import uuid

from django.conf import settings
from django.core import signing
from django.db import transaction
from django.db.models import Case, Count, F, IntegerField, Q, QuerySet, When, Window
from django.db.models.functions import Coalesce, RowNumber
from django.utils import timezone
from django.utils.text import slugify
from rest_framework import status
from rest_framework.exceptions import APIException, NotFound

from apps.content.models import Subject
from apps.content.pdf_services import public_pdf_books

from .models import GameSession, GameTopic, Option, Question

ANSWER_TOKEN_SALT = "games.answer"  # noqa: S105 — signing salt, sir emas
# Slug oxiridagi bo'lim id'si qismi (12 hex = 48 bit): nom qismi faqat chiroy uchun.
SLUG_ID_HEX = 12
SLUG_TITLE_MAX = 60

# --- Xatolar ---


class InvalidAnswerToken(APIException):
    status_code = status.HTTP_400_BAD_REQUEST
    default_code = "invalid_answer_token"
    default_detail = "Answer token is invalid or expired."


class SessionFinished(APIException):
    status_code = status.HTTP_409_CONFLICT
    default_code = "session_finished"
    default_detail = "This game session is already finished."


class NotEnoughQuestions(APIException):
    status_code = status.HTTP_409_CONFLICT
    default_code = "not_enough_questions"
    default_detail = "The topic does not have enough active questions for a game."


# --- Mavzular ---


def topic_slug(topic: GameTopic) -> str:
    """`kvadrat-tenglamalar-3f2a9c1d0b4e`: nom (ixtiyoriy) + mavzu id'sining 12 hex boshi.

    Darslik mavzusida `topic.pk == chapter.pk` — eski havolalar o'zgarmaydi.
    """
    title = slugify(topic.display_title)[:SLUG_TITLE_MAX].strip("-")
    short = topic.pk.hex[:SLUG_ID_HEX]
    return f"{title}-{short}" if title else short


def _slug_id_prefix(slug: str) -> str | None:
    """Slug oxiridagi hex → UUID matn ko'rinishidagi prefiks (`xxxxxxxx-xxxx`)."""
    short = slug.rsplit("-", 1)[-1].lower()
    if len(short) != SLUG_ID_HEX or any(ch not in "0123456789abcdef" for ch in short):
        return None
    return f"{short[:8]}-{short[8:]}"


def playable_topics() -> QuerySet[GameTopic]:
    """O'yin uchun yetarli faol savoli bor mavzular: darslik mavzusi — nashr qilingan kitobda,
    erkin mavzu — `is_active`."""
    return (
        GameTopic.objects.filter(
            Q(chapter__book__in=public_pdf_books()) | Q(chapter__isnull=True, is_active=True)
        )
        .annotate(question_count=Count("questions", filter=Q(questions__is_active=True)))
        .filter(question_count__gte=settings.GAMES_MIN_QUESTIONS)
        .select_related("chapter__book__subject", "chapter__parent", "subject")
    )


def _filter_grade(topics: QuerySet[GameTopic], grade: int) -> QuerySet[GameTopic]:
    return topics.filter(Q(chapter__book__grade=grade) | Q(chapter__isnull=True, grade=grade))


def _filter_subject(topics: QuerySet[GameTopic], subject: str) -> QuerySet[GameTopic]:
    return topics.filter(
        Q(chapter__book__subject__slug=subject) | Q(chapter__isnull=True, subject__slug=subject)
    )


def _filter_query(topics: QuerySet[GameTopic], query: str) -> QuerySet[GameTopic]:
    query = query.strip()
    if not query:
        return topics
    condition = Q()
    # Lotin va kirill yozuvi: uz-Cyrl matnlari bazada lotinda (frontend runtime'da o'giradi).
    for term in {query, cyr_to_lat(query)}:
        condition |= (
            Q(title__icontains=term)
            | Q(chapter__title__icontains=term)
            | Q(chapter__book__title__uz__icontains=term)
            | Q(chapter__book__title__ru__icontains=term)
            | Q(chapter__book__title__en__icontains=term)
            | Q(chapter__book__subject__title__uz__icontains=term)
            | Q(chapter__book__subject__title__ru__icontains=term)
            | Q(chapter__book__subject__title__en__icontains=term)
            | Q(subject__title__uz__icontains=term)
            | Q(subject__title__ru__icontains=term)
            | Q(subject__title__en__icontains=term)
        )
    return topics.filter(condition)


# Ro'yxat tartibi: sinf, avval darslik mavzulari (keyin erkinlari), fan, darslik, mundarija.
TOPIC_ORDER = (
    "sort_grade",
    "sort_kind",
    "sort_subject",
    "chapter__book_id",
    "chapter__order",
    "chapter__page",
    "title",
)


def _sorted(topics: QuerySet[GameTopic]) -> QuerySet[GameTopic]:
    return topics.annotate(
        sort_grade=Coalesce(F("chapter__book__grade"), F("grade")),
        sort_subject=Coalesce(F("chapter__book__subject__order"), F("subject__order")),
        sort_subject_id=Coalesce(F("chapter__book__subject_id"), F("subject_id")),
        # Bir sinf ichida avval darslik mavzulari, keyin erkinlari (nom bo'yicha).
        sort_kind=Case(When(chapter__isnull=True, then=1), default=0, output_field=IntegerField()),
    )


def search_topics(
    query: str = "",
    grade: int | None = None,
    subject: str = "",
    per_subject: int | None = None,
):
    """`per_subject` berilsa — har fandan (filtrlar ichida) faqat birinchi N ta mavzu, fanlar
    tartibida (`/games` ko'rinishi: fan kartasi va «Yana ko'rsatish»)."""
    topics = _filter_query(playable_topics(), query)
    if grade is not None:
        topics = _filter_grade(topics, grade)
    if subject:
        topics = _filter_subject(topics, subject)
    topics = _sorted(topics)
    if not per_subject:
        return topics.order_by(*TOPIC_ORDER)
    # Savollar soni agregatli (HAVING) so'rov ustida oyna funksiyasi — id'lar orqali.
    first = (
        _sorted(GameTopic.objects.filter(pk__in=topics.values("pk")))
        .annotate(
            subject_rank=Window(
                RowNumber(), partition_by=[F("sort_subject_id")], order_by=list(TOPIC_ORDER)
            )
        )
        .filter(subject_rank__lte=per_subject)
        .values_list("pk", flat=True)
    )
    return topics.filter(pk__in=list(first)).order_by(
        F("sort_subject").asc(nulls_last=True), "sort_subject_id", *TOPIC_ORDER
    )


def topic_facets(query: str = "", grade: int | None = None, subject: str = "") -> dict:
    """`/games` filtrlari uchun sonlar: sinflar fan filtri bilan, fanlar sinf filtri bilan (o'zi
    hisobga olinmaydi — tanlovni almashtirish doim ko'rinadi). Faqat o'ynasa bo'ladigan
    mavzular; fansiz erkin mavzu fanlar ro'yxatiga kirmaydi."""
    base = _filter_query(playable_topics(), query)
    by_grade = _filter_subject(base, subject) if subject else base
    by_subject = _filter_grade(base, grade) if grade is not None else base

    def grouped(topics: QuerySet[GameTopic]) -> QuerySet[GameTopic]:
        # Savollar soni agregatli (HAVING) so'rovni qayta guruhlab bo'lmaydi — id'lar orqali.
        return GameTopic.objects.filter(pk__in=topics.values("pk")).annotate(
            facet_grade=Coalesce(F("chapter__book__grade"), F("grade")),
            facet_subject=Coalesce(F("chapter__book__subject_id"), F("subject_id")),
        )

    grades = (
        grouped(by_grade).values("facet_grade").annotate(count=Count("pk")).order_by("facet_grade")
    )
    subject_counts = {
        row["facet_subject"]: row["count"]
        for row in grouped(by_subject)
        .exclude(facet_subject__isnull=True)
        .values("facet_subject")
        .annotate(count=Count("pk"))
    }
    subjects = Subject.objects.filter(pk__in=subject_counts).order_by("order", "slug")
    return {
        "total": base.count(),
        "grades": [
            {"grade": row["facet_grade"], "count": row["count"]}
            for row in grades
            if row["facet_grade"] is not None
        ],
        "subjects": [
            {"slug": item.slug, "title": item.title, "count": subject_counts[item.pk]}
            for item in subjects
        ],
    }


def get_playable_topic(slug: str) -> GameTopic:
    prefix = _slug_id_prefix(slug)
    topic = playable_topics().filter(id__startswith=prefix).first() if prefix else None
    if topic is None:
        raise NotFound("Topic not found.")
    return topic


# --- Savollar va javob tokeni ---


def random_questions(topic: GameTopic, count: int) -> list[Question]:
    """Faol savollardan tasodifiy `count` tasi; har birida variantlar ham aralashgan."""
    ids = list(topic.questions.filter(is_active=True).values_list("pk", flat=True))
    picked = random.sample(ids, min(count, len(ids)))
    by_id = {
        question.pk: question
        for question in Question.objects.filter(pk__in=picked).prefetch_related("options")
    }
    questions = [by_id[pk] for pk in picked]
    for question in questions:
        options = list(question.options.all())
        random.shuffle(options)
        question.shuffled_options = options
    return questions


def answer_token(question: Question) -> str:
    """Imzolangan token: faqat savol id'si (to'g'ri javob tokenda yo'q — u ochiq o'qiladi)."""
    return signing.dumps({"q": question.pk.hex}, salt=ANSWER_TOKEN_SALT, compress=True)


def check_answer(token: str, option_id: uuid.UUID) -> dict:
    try:
        data = signing.loads(
            token, salt=ANSWER_TOKEN_SALT, max_age=settings.GAMES_ANSWER_TOKEN_MAX_AGE
        )
        question_id = uuid.UUID(data["q"])
    except (signing.BadSignature, KeyError, TypeError, ValueError):
        raise InvalidAnswerToken() from None
    options = list(Option.objects.filter(question_id=question_id).values("pk", "is_correct"))
    if not options:
        raise InvalidAnswerToken()
    if option_id not in {option["pk"] for option in options}:
        raise InvalidAnswerToken()
    correct_id = next(option["pk"] for option in options if option["is_correct"])
    return {"correct": option_id == correct_id, "correct_option_id": correct_id}


# --- Statistika ---


def start_session(user, game_type: str, topic: GameTopic | None) -> GameSession:
    """Faqat statistika uchun yozuv: hech narsa sarflamaydi va hech qachon bloklanmaydi."""
    return GameSession.objects.create(user=user, topic=topic, game_type=game_type)


def finish_session(session: GameSession, data: dict) -> GameSession:
    with transaction.atomic():
        session = GameSession.objects.select_for_update().get(pk=session.pk)
        if session.finished_at is not None:
            raise SessionFinished()
        if "game_type" in data:
            session.game_type = data["game_type"]
        if "topic" in data:
            session.topic = data["topic"]
        session.teams = data["teams"]
        session.duration_seconds = data["duration_seconds"]
        session.finished_at = timezone.now()
        session.save()
    return session


def delete_user_data(user) -> None:
    """`delete_account` uchun: o'yin tarixi."""
    GameSession.objects.filter(user=user).delete()


def export_user_data(user) -> dict:
    return {"sessions": GameSession.objects.filter(user=user).select_related("topic__chapter")}


# --- Kirill → lotin (qidiruv uchun) ---

_CYR_TO_LAT = {
    "а": "a", "б": "b", "в": "v", "г": "g", "д": "d", "е": "e", "ё": "yo", "ж": "j",
    "з": "z", "и": "i", "й": "y", "к": "k", "л": "l", "м": "m", "н": "n", "о": "o",
    "п": "p", "р": "r", "с": "s", "т": "t", "у": "u", "ф": "f", "х": "x", "ц": "ts",
    "ч": "ch", "ш": "sh", "щ": "sh", "ъ": "'", "ы": "i", "ь": "", "э": "e", "ю": "yu",
    "я": "ya", "ў": "o'", "қ": "q", "ғ": "g'", "ҳ": "h",
}  # fmt: skip


def cyr_to_lat(text: str) -> str:
    """O'zbek kirill → lotin (taxminiy, faqat qidiruv uchun; registr ahamiyatsiz)."""
    return "".join(_CYR_TO_LAT.get(ch, ch) for ch in text.lower())
