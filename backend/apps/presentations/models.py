from django.conf import settings
from django.db import models

from apps.core.models import TimeStampedModel, UUIDModel

from .themes import THEMES


class Source(models.TextChoices):
    TEMPLATE = "template", "Template"
    PDF = "pdf", "PDF"


class Status(models.TextChoices):
    DRAFT = "draft", "Draft"
    PUBLISHED = "published", "Published"


class ConversionStatus(models.TextChoices):
    NONE = "none", "None"
    QUEUED = "queued", "Queued"
    PROCESSING = "processing", "Processing"
    READY = "ready", "Ready"
    FAILED = "failed", "Failed"


ThemeChoices = models.TextChoices("ThemeChoices", [(theme, theme) for theme in THEMES])


class Presentation(UUIDModel, TimeStampedModel):
    """Mavzu (mundarija bo'limi) prezentatsiyasi: shablon slaydlar (`slides`) yoki PDF betlari.

    Bitta bo'limga bitta prezentatsiya. `subject` — tema kaliti (yaratishda kitob fanidan olinadi),
    `theme_override` bo'lsa u ustun.
    """

    chapter = models.ForeignKey(
        "content.PdfBookChapter", on_delete=models.CASCADE, related_name="presentations"
    )
    title = models.CharField(max_length=200)
    slug = models.SlugField(max_length=80, unique=True, editable=False)
    subject = models.CharField(max_length=16, choices=ThemeChoices.choices, default="default")
    theme_override = models.CharField(
        max_length=16, choices=ThemeChoices.choices, blank=True, default=""
    )
    grade = models.PositiveSmallIntegerField(default=1)
    source = models.CharField(max_length=10, choices=Source.choices, default=Source.TEMPLATE)
    status = models.CharField(
        max_length=10, choices=Status.choices, default=Status.DRAFT, db_index=True
    )
    slides = models.JSONField(default=list, blank=True)
    published_at = models.DateTimeField(null=True, blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="+",
    )
    # PDF manba (5-bosqich): asl fayl private saqlashda, betlar — ommaviy WebP.
    pdf_file = models.TextField(blank=True, default="", editable=False)
    pdf_size = models.PositiveBigIntegerField(default=0, editable=False)
    page_images = models.JSONField(default=list, blank=True, editable=False)
    page_count = models.PositiveIntegerField(default=0, editable=False)
    conversion_status = models.CharField(
        max_length=12, choices=ConversionStatus.choices, default=ConversionStatus.NONE
    )
    conversion_progress = models.PositiveSmallIntegerField(default=0)
    conversion_error = models.CharField(max_length=64, blank=True, default="")

    class Meta:
        ordering = ["-updated_at"]
        constraints = [
            models.UniqueConstraint(fields=["chapter"], name="presentations_one_per_chapter"),
        ]

    def __str__(self) -> str:
        return self.title

    @property
    def theme(self) -> str:
        return self.theme_override or self.subject

    @property
    def slide_count(self) -> int:
        return len(self.slides) if self.source == Source.TEMPLATE else self.page_count


class PresentationProgress(TimeStampedModel):
    """O'quvchi jarayoni: oxirgi slayd, ko'rilgan slaydlar (id) va test natijalari.

    `client_updated_at` — qat'iy yangiroq mijoz vaqti yutadi (`learning.apply_pdf_progress` kabi).
    """

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="presentation_progress"
    )
    presentation = models.ForeignKey(
        Presentation, on_delete=models.CASCADE, related_name="progress"
    )
    last_slide = models.PositiveSmallIntegerField(default=0)
    completed_slides = models.JSONField(default=list, blank=True)
    quiz_scores = models.JSONField(default=dict, blank=True)
    client_updated_at = models.DateTimeField()

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["user", "presentation"], name="presentations_progress_unique"
            ),
        ]
