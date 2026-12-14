"""Mavzu testi (xarita): savol tanlash, javobni tekshirish, jon, yulduz va XP.

To'g'ri javob mijozga faqat javobdan keyin beriladi. Javob yozuvi (`QuizAnswer`) takror so'rovni
o'zgarishsiz qaytaradi; XP savol bo'yicha bitta `QuestionProgress` yozuvida — ikki marta yozilmaydi.
"""

import random
from dataclasses import dataclass

from django.db import IntegrityError, transaction
from django.db.models import Sum
from django.utils import timezone
from rest_framework import status
from rest_framework.exceptions import APIException, NotFound, ValidationError

from apps.games.models import QUIZ_MIN_QUESTIONS, Difficulty, Question

from ..models import (
    QuestionProgress,
    QuizAnswer,
    QuizSession,
    QuizStatus,
    TopicProgress,
    XpEvent,
)
from .topics import record_test, visible_chapters

QUIZ_SIZE = 10
XP_BY_DIFFICULTY = {Difficulty.EASY: 10, Difficulty.MEDIUM: 15, Difficulty.HARD: 20}
XP_AFTER_MISTAKE = 5


class NotEnoughQuizQuestions(APIException):
    status_code = status.HTTP_409_CONFLICT
    default_code = "not_enough_questions"
    default_detail = "The topic does not have enough active questions for a test."


class QuizFinished(APIException):
    status_code = status.HTTP_409_CONFLICT
    default_code = "quiz_finished"
    default_detail = "This test is already finished."


class QuestionMismatch(APIException):
    status_code = status.HTTP_409_CONFLICT
    default_code = "question_mismatch"
    default_detail = "This is not the current question of the test."


@dataclass
class QuizState:
    session: QuizSession
    answers: list[QuizAnswer]
    # Javob berilmagan (va hali faol) savollar, tartib bo'yicha.
    pending: list[Question]


def _active_questions(chapter_id):
    return Question.objects.filter(topic__chapter_id=chapter_id, is_active=True)


def quiz_state(session: QuizSession) -> QuizState:
    answers = list(session.answers.all())
    answered = {str(answer.question_id) for answer in answers}
    rows = _active_questions(session.chapter_id).filter(pk__in=session.question_ids)
    by_id = {str(q.pk): q for q in rows.prefetch_related("options")}
    pending = [by_id[pk] for pk in session.question_ids if pk in by_id and pk not in answered]
    return QuizState(session, answers, pending)


def shuffled_options(session: QuizSession, question: Question) -> list:
    """Har sessiyada boshqa tartib, lekin qayta ochilganda o'sha."""
    options = list(question.options.all())
    random.Random(f"{session.pk}:{question.pk}").shuffle(options)  # noqa: S311 — tartib, sir emas
    return options


def pick_questions(user, chapter_id) -> list[str]:
    """Avval yangi, keyin xato qilingan (yechilmagan), keyin qolgani; guruh ichida tasodifiy."""
    ids = list(_active_questions(chapter_id).values_list("pk", flat=True))
    solved_at = dict(
        QuestionProgress.objects.filter(user=user, question_id__in=ids).values_list(
            "question_id", "solved_at"
        )
    )
    random.shuffle(ids)
    ids.sort(key=lambda pk: 0 if pk not in solved_at else 1 if solved_at[pk] is None else 2)
    return [str(pk) for pk in ids[:QUIZ_SIZE]]


@transaction.atomic
def start_quiz(user, chapter_id) -> QuizState:
    """Faol sessiya bo'lsa — o'sha (davom etish), aks holda yangisi."""
    if not visible_chapters([chapter_id]).exists():
        raise NotFound("Topic not found.")
    active = QuizSession.objects.filter(user=user, chapter_id=chapter_id, status=QuizStatus.ACTIVE)
    session = active.select_for_update().first()
    if session is not None:
        state = quiz_state(session)
        if state.pending:
            return state
        # Qolgan savollar o'chirilgan: javob bor bo'lsa yakunlanadi, bo'lmasa qaytadan.
        if state.answers:
            _finish(session, state.answers, QuizStatus.PASSED)
            return state
        session.delete()
    ids = pick_questions(user, chapter_id)
    if len(ids) < QUIZ_MIN_QUESTIONS:
        raise NotEnoughQuizQuestions()
    try:
        with transaction.atomic():
            session = QuizSession.objects.create(user=user, chapter_id=chapter_id, question_ids=ids)
    except IntegrityError:
        session = active.get()  # parallel so'rov yaratib ulgurdi
    return quiz_state(session)


def award(user, question: Question, correct: bool) -> int:
    """Javobni savol holatiga yozadi va olingan XP'ni qaytaradi (tranzaksiya ichida chaqiriladi)."""
    progress, _ = QuestionProgress.objects.select_for_update().get_or_create(
        user=user, question=question
    )
    if not correct:
        progress.wrong_count += 1
        progress.mistake_at = timezone.now()
        progress.save(update_fields=["wrong_count", "mistake_at", "updated_at"])
        return 0
    progress.mistake_at = None
    if progress.solved_at:
        progress.save(update_fields=["mistake_at", "updated_at"])
        return 0
    progress.xp = (
        XP_AFTER_MISTAKE if progress.wrong_count else XP_BY_DIFFICULTY[question.difficulty]
    )
    progress.solved_at = timezone.now()
    progress.save(update_fields=["xp", "solved_at", "mistake_at", "updated_at"])
    XpEvent.objects.create(user=user, amount=progress.xp, created_at=progress.solved_at)
    return progress.xp


def _finish(session: QuizSession, answers: list[QuizAnswer], result: QuizStatus) -> None:
    session.status = result
    session.save(update_fields=["status", "updated_at"])
    correct = sum(answer.correct for answer in answers)
    total = max(len(session.question_ids), 1)
    record_test(session.user, session.chapter_id, round(correct * 100 / total))
    TopicProgress.objects.filter(
        user=session.user, chapter_id=session.chapter_id, best_stars__lt=session.stars
    ).update(best_stars=session.stars)


@transaction.atomic
def answer_quiz(user, session_id, question_id, option_id) -> tuple[QuizAnswer, QuizState]:
    session = QuizSession.objects.select_for_update().filter(pk=session_id, user=user).first()
    if session is None:
        raise NotFound("Test not found.")
    repeated = session.answers.filter(question_id=question_id).first()
    if repeated is not None:
        return repeated, quiz_state(session)
    if session.status != QuizStatus.ACTIVE:
        raise QuizFinished()
    state = quiz_state(session)
    if not state.pending or state.pending[0].pk != question_id:
        raise QuestionMismatch()
    question = state.pending.pop(0)
    options = {option.pk: option.is_correct for option in question.options.all()}
    if option_id not in options:
        raise ValidationError({"option_id": ["invalid_option"]})
    correct = options[option_id]
    xp = award(user, question, correct)
    answer = QuizAnswer.objects.create(
        session=session,
        question_id=question.pk,
        correct_option_id=next(pk for pk, right in options.items() if right),
        correct=correct,
        xp=xp,
    )
    state.answers.append(answer)
    session.xp_earned += xp
    session.lives -= 0 if correct else 1
    session.save(update_fields=["xp_earned", "lives", "updated_at"])
    if session.lives == 0:
        _finish(session, state.answers, QuizStatus.FAILED)
    elif not state.pending:
        _finish(session, state.answers, QuizStatus.PASSED)
    return answer, state


def total_xp(user) -> int:
    return QuestionProgress.objects.filter(user=user).aggregate(total=Sum("xp"))["total"] or 0
