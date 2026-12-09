"""Ustozning shaxsiy interaktiv o'yinlari.

Admin o'yinlari (`apps.games`: `GameTopic`/`Question`/`Option`) bilan aralashmasligi uchun alohida
jadvallar: ustoz o'yini hech qachon ochiq `/games` ro'yxatiga, admin panelga va statistikaga
tushmaydi. Savol shakli admin savolidagi bilan bir xil: matn, ixtiyoriy rasm, qiyinlik va aniq
4 variant (1 ta to'g'ri).
"""

from django.conf import settings
from django.core.validators import MaxValueValidator
from django.db import models

from apps.content.storage import covers_storage
from apps.core.models import TimeStampedModel, UUIDModel
from apps.games.models import OPTIONS_PER_QUESTION, Difficulty

TITLE_MAX = 120
QUESTION_TEXT_MAX = 500
OPTION_TEXT_MAX = 200
QUESTIONS_MAX = 100
GAMES_PER_TEACHER_MAX = 100


# Eng kam savol: admin o'yin mavzusi chegarasi bilan bir xil (o'yin formati o'ynashda tanlanadi).
MIN_QUESTIONS = 8


class TeacherGame(UUIDModel, TimeStampedModel):
    teacher = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="teacher_games"
    )
    title = models.CharField(max_length=TITLE_MAX)

    class Meta:
        ordering = ["-updated_at"]
        indexes = [models.Index(fields=["teacher", "-updated_at"])]

    def __str__(self):
        return self.title


class TeacherGameQuestion(UUIDModel):
    game = models.ForeignKey(TeacherGame, on_delete=models.CASCADE, related_name="questions")
    text = models.CharField(max_length=QUESTION_TEXT_MAX)
    image = models.FileField(upload_to="images/", blank=True, null=True, storage=covers_storage)
    difficulty = models.CharField(
        max_length=8, choices=Difficulty.choices, default=Difficulty.MEDIUM
    )
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["order", "id"]

    def __str__(self):
        return self.text[:60]


class TeacherGameOption(UUIDModel):
    question = models.ForeignKey(
        TeacherGameQuestion, on_delete=models.CASCADE, related_name="options"
    )
    text = models.CharField(max_length=OPTION_TEXT_MAX)
    is_correct = models.BooleanField(default=False)
    # 0..3: savoldagi joyi (A, B, C, D).
    order = models.PositiveSmallIntegerField(
        validators=[MaxValueValidator(OPTIONS_PER_QUESTION - 1)]
    )

    class Meta:
        ordering = ["order", "id"]
        constraints = [
            models.UniqueConstraint(
                fields=["question", "order"], name="teacher_games_option_order_unique"
            ),
            models.UniqueConstraint(
                fields=["question"],
                condition=models.Q(is_correct=True),
                name="teacher_games_option_one_correct",
            ),
            models.CheckConstraint(
                condition=models.Q(order__lt=OPTIONS_PER_QUESTION),
                name="teacher_games_option_order_lt_4",
            ),
        ]

    def __str__(self):
        return self.text[:60]
