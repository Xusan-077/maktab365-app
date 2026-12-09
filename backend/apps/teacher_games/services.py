"""Ustoz o'yinlari mantiqi: nested yozish, tasodifiy savollar, javob tokeni."""

import random
import uuid

from django.conf import settings
from django.core import signing
from django.db import transaction
from rest_framework import status
from rest_framework.exceptions import APIException

from .models import TeacherGame, TeacherGameOption, TeacherGameQuestion

# Admin tokenidan farqli tuz va prefiks: ular bir-birining o'rniga o'tmaydi.
ANSWER_TOKEN_SALT = "teacher_games.answer"  # noqa: S105 — signing salt, sir emas
TOKEN_PREFIX = "tg."  # noqa: S105 — frontend tokenni shu bo'yicha shu API'ga yo'naltiradi


class InvalidAnswerToken(APIException):
    status_code = status.HTTP_400_BAD_REQUEST
    default_code = "invalid_answer_token"
    default_detail = "Answer token is invalid or expired."


def own_games(user):
    """Ustoz faqat o'z o'yinlarini ko'radi: begonaniki 404."""
    return TeacherGame.objects.filter(teacher=user)


def _sync_options(question: TeacherGameQuestion, options: list[dict]) -> None:
    # Avval to'g'ri belgisini olib tashlaymiz: "bitta to'g'ri" cheklovi oraliq holatda buzilmasin.
    question.options.update(is_correct=False)
    existing = {option.pk: option for option in question.options.all()}
    keep: set = set()
    for order, data in enumerate(options):
        option = existing.get(data.get("id")) or TeacherGameOption(question=question)
        option.text = data["text"]
        option.is_correct = data["is_correct"]
        option.order = order
        option.save()
        keep.add(option.pk)
    question.options.exclude(pk__in=keep).delete()


def _sync_questions(game: TeacherGame, questions: list[dict]) -> None:
    existing = {question.pk: question for question in game.questions.all()}
    keep: set = set()
    for order, data in enumerate(questions):
        question = existing.get(data.get("id")) or TeacherGameQuestion(game=game)
        question.text = data["text"]
        question.difficulty = data.get("difficulty", question.difficulty or "medium")
        question.order = order
        if "image" in data:
            question.image = data["image"] or None
        question.save()
        _sync_options(question, data["options"])
        keep.add(question.pk)
    game.questions.exclude(pk__in=keep).delete()


@transaction.atomic
def save_game(serializer, teacher) -> TeacherGame:
    data = dict(serializer.validated_data)
    questions = data.pop("questions", None)
    if serializer.instance is None:
        game = TeacherGame.objects.create(teacher=teacher, **data)
    else:
        game = serializer.instance
        for field, value in data.items():
            setattr(game, field, value)
        game.save()
    if questions is not None:
        _sync_questions(game, questions)
    # Faqat savollar o'zgargan bo'lsa ham `updated_at` yangilansin.
    game.save(update_fields=["updated_at"])
    return game


def random_questions(game: TeacherGame, count: int) -> list[TeacherGameQuestion]:
    """Tasodifiy `count` savol; har birida variantlar ham aralashgan."""
    ids = list(game.questions.values_list("pk", flat=True))
    picked = random.sample(ids, min(count, len(ids)))
    by_id = {
        question.pk: question
        for question in TeacherGameQuestion.objects.filter(pk__in=picked).prefetch_related(
            "options"
        )
    }
    questions = [by_id[pk] for pk in picked]
    for question in questions:
        options = list(question.options.all())
        random.shuffle(options)
        question.shuffled_options = options
    return questions


def clamp_count(count: int | None) -> int:
    count = count or settings.GAMES_DEFAULT_QUESTIONS
    return min(max(count, settings.GAMES_MIN_COUNT), settings.GAMES_MAX_COUNT)


def answer_token(question: TeacherGameQuestion) -> str:
    signed = signing.dumps({"q": question.pk.hex}, salt=ANSWER_TOKEN_SALT, compress=True)
    return f"{TOKEN_PREFIX}{signed}"


def check_answer(user, token: str, option_id: uuid.UUID) -> dict:
    """Javobni tekshiradi; savol shu ustozniki bo'lishi shart (begonaniki — noto'g'ri token)."""
    try:
        if not token.startswith(TOKEN_PREFIX):
            raise signing.BadSignature
        data = signing.loads(
            token.removeprefix(TOKEN_PREFIX),
            salt=ANSWER_TOKEN_SALT,
            max_age=settings.GAMES_ANSWER_TOKEN_MAX_AGE,
        )
        question_id = uuid.UUID(data["q"])
    except (signing.BadSignature, KeyError, TypeError, ValueError):
        raise InvalidAnswerToken() from None
    options = list(
        TeacherGameOption.objects.filter(
            question_id=question_id, question__game__teacher=user
        ).values("pk", "is_correct")
    )
    if not options or option_id not in {option["pk"] for option in options}:
        raise InvalidAnswerToken()
    correct_id = next(option["pk"] for option in options if option["is_correct"])
    return {"correct": option_id == correct_id, "correct_option_id": correct_id}
