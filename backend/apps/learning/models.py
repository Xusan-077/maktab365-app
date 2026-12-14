from django.conf import settings
from django.db import models
from django.db.models import Q
from django.utils import timezone

from apps.core.models import TimeStampedModel, UUIDModel

# Testdagi jon soni; o'tilganda qolgan jon — yulduzlar.
QUIZ_LIVES = 3


class PdfReadStatus(models.TextChoices):
    IN_PROGRESS = "in_progress", "In progress"
    READ = "read", "Read"


class PdfReadProgress(UUIDModel, TimeStampedModel):
    """PDF darslikda oxirgi ochilgan sahifa (foydalanuvchi + kitob uchun bitta yozuv)."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="pdf_progress"
    )
    pdf_book = models.ForeignKey("content.PdfBook", on_delete=models.CASCADE, related_name="+")
    last_page = models.PositiveIntegerField()
    # Faqat shu vaqtdan yangiroq mijoz yozuvi sahifani almashtiradi: kech kelgan eski yozuv
    # (boshqa qurilma, oflayn navbat) yangisini bosmaydi.
    client_updated_at = models.DateTimeField(null=True, blank=True)
    # Holat monoton: `read` bir marta qo'yilgach orqaga qaytmaydi (o'quvchi sahifaga qaytsa ham).
    read_status = models.CharField(
        max_length=16, choices=PdfReadStatus.choices, default=PdfReadStatus.IN_PROGRESS
    )
    first_opened_at = models.DateTimeField(default=timezone.now)
    read_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["user", "pdf_book"], name="pdf_progress_once_per_book"),
            models.CheckConstraint(condition=Q(last_page__gte=1), name="pdf_progress_page_min_1"),
        ]
        indexes = [models.Index(fields=["user", "-updated_at"])]

    def __str__(self):
        return f"{self.user_id}/{self.pdf_book_id}"


class PdfBookmark(UUIDModel):
    """Saqlangan PDF darslik (foydalanuvchi + kitob uchun bitta yozuv)."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="pdf_bookmarks"
    )
    pdf_book = models.ForeignKey("content.PdfBook", on_delete=models.CASCADE, related_name="+")
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(fields=["user", "pdf_book"], name="pdf_bookmark_once_per_book")
        ]

    def __str__(self):
        return f"{self.user_id}/{self.pdf_book_id}"


class StudyGoal(UUIDModel, TimeStampedModel):
    """O'quvchining shaxsiy rejasi: nom, ixtiyoriy kitob va muddat."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="study_goals"
    )
    title = models.CharField(max_length=200)
    pdf_book = models.ForeignKey(
        "content.PdfBook", null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )
    due_date = models.DateField(null=True, blank=True)
    done_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        indexes = [models.Index(fields=["user", "done_at"])]

    def __str__(self):
        return f"{self.user_id}/{self.title}"


class TopicProgress(UUIDModel):
    """O'quvchining mavzudagi holati: betlarini o'qib chiqqani va o'z-o'zini tekshirish testi."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="topic_progress"
    )
    chapter = models.ForeignKey(
        "content.PdfBookChapter", on_delete=models.CASCADE, related_name="+"
    )
    # Mavzu betlari to'liq o'qilgan vaqt; `null` — hali o'qilmagan (faqat test ishlangan).
    read_at = models.DateTimeField(null=True, blank=True)
    # Eng yaxshi test natijasi, foizda (0–100); `null` — test ishlanmagan.
    best_score = models.PositiveSmallIntegerField(null=True, blank=True)
    tested_at = models.DateTimeField(null=True, blank=True)
    # Test sessiyasidagi eng yaxshi yulduz (0 — hali o'tilmagan, 1–3).
    best_stars = models.PositiveSmallIntegerField(default=0, db_default=0)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["user", "chapter"], name="topic_completion_once"),
            models.CheckConstraint(
                condition=models.Q(best_score__isnull=True) | models.Q(best_score__lte=100),
                name="topic_progress_score_range",
            ),
            models.CheckConstraint(
                condition=models.Q(best_stars__lte=QUIZ_LIVES), name="topic_progress_stars_range"
            ),
        ]

    def __str__(self):
        return f"{self.user_id}/{self.chapter_id}"


class QuestionProgress(UUIDModel, TimeStampedModel):
    """Savol bo'yicha o'quvchi holati va undan olingan XP (foydalanuvchi + savol — bitta yozuv).

    Umumiy XP shu yozuvlar yig'indisi, shuning uchun savol o'chirilsa ham yozuv qoladi.
    """

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="question_progress"
    )
    question = models.ForeignKey(
        "games.Question", null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )
    wrong_count = models.PositiveIntegerField(default=0)
    solved_at = models.DateTimeField(null=True, blank=True)
    xp = models.PositiveSmallIntegerField(default=0)
    # «Mening xatolarim»: oxirgi xato javob vaqti; to'g'ri topilganda `null`.
    mistake_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["user", "question"], name="question_progress_once")
        ]
        indexes = [
            models.Index(
                fields=["user", "mistake_at"],
                condition=models.Q(mistake_at__isnull=False),
                name="question_progress_mistakes",
            )
        ]

    def __str__(self):
        return f"{self.user_id}/{self.question_id}"


class XpEvent(UUIDModel):
    """XP tarixi (reytingning «shu oy» bo'limi uchun). Har yozuv — bitta savoldan olingan XP."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="xp_events"
    )
    amount = models.PositiveSmallIntegerField()
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        indexes = [
            models.Index(fields=["user", "created_at"]),
            models.Index(fields=["created_at"]),
        ]

    def __str__(self):
        return f"{self.user_id}/+{self.amount}"


class QuizStatus(models.TextChoices):
    ACTIVE = "active", "Active"
    PASSED = "passed", "Passed"
    FAILED = "failed", "Failed"


class QuizSession(UUIDModel, TimeStampedModel):
    """Mavzu testining bitta urinishi: yopilsa ham shu joyidan davom etadi."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="quiz_sessions"
    )
    chapter = models.ForeignKey(
        "content.PdfBookChapter", on_delete=models.CASCADE, related_name="+"
    )
    # Tanlangan savollar tartibi (UUID matnlari).
    question_ids = models.JSONField(default=list)
    lives = models.PositiveSmallIntegerField(default=QUIZ_LIVES)
    xp_earned = models.PositiveIntegerField(default=0)
    status = models.CharField(max_length=8, choices=QuizStatus.choices, default=QuizStatus.ACTIVE)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["user", "chapter"],
                condition=models.Q(status=QuizStatus.ACTIVE),
                name="quiz_one_active_per_chapter",
            )
        ]

    def __str__(self):
        return f"{self.user_id}/{self.chapter_id}/{self.status}"

    @property
    def stars(self) -> int:
        return self.lives if self.status == QuizStatus.PASSED else 0


class QuizAnswer(UUIDModel):
    """Sessiyadagi javob: takror so'rov shu yozuvni qaytaradi (XP ikki marta yozilmaydi)."""

    session = models.ForeignKey(QuizSession, on_delete=models.CASCADE, related_name="answers")
    question_id = models.UUIDField()
    correct_option_id = models.UUIDField()
    correct = models.BooleanField()
    xp = models.PositiveSmallIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at"]
        constraints = [
            models.UniqueConstraint(fields=["session", "question_id"], name="quiz_answer_once")
        ]

    def __str__(self):
        return f"{self.session_id}/{self.question_id}"
