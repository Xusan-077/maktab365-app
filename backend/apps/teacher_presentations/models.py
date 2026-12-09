"""Ustozning shaxsiy taqdimotlari (PDF).

Admin taqdimotlari (`apps.presentations.Presentation`) bilan aralashmasligi uchun alohida jadval:
ustoz taqdimoti ochiq katalogga, admin ro'yxatiga va statistikaga tushmaydi. Fayl saqlash va
tekshirish mexanizmi admin taqdimotlarinikidek (`apps.presentations.storage`).
"""

import uuid

from django.conf import settings
from django.db import models

from apps.content.storage import covers_storage
from apps.core.models import TimeStampedModel, UUIDModel

TITLE_MAX = 200
PRESENTATIONS_PER_TEACHER_MAX = 200


def pdf_upload_to(instance: "TeacherPresentation", _filename: str) -> str:
    return f"presentations/{instance.pk}/{uuid.uuid4().hex}.pdf"


class TeacherPresentation(UUIDModel, TimeStampedModel):
    teacher = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="teacher_presentations"
    )
    title = models.CharField(max_length=TITLE_MAX)
    # Fayl yuklanguncha bo'sh; ommaviy `covers` saqlashida, taxmin qilib bo'lmaydigan kalit bilan.
    pdf_file = models.FileField(
        storage=covers_storage, upload_to=pdf_upload_to, max_length=255, blank=True, editable=False
    )
    pdf_size = models.PositiveBigIntegerField(default=0, editable=False)
    page_count = models.PositiveIntegerField(default=0, editable=False)
    # Tugallanmagan to'g'ridan-to'g'ri (R2/S3 multipart) yuklash.
    pending_file = models.TextField(blank=True, default="", editable=False)
    pending_upload_id = models.TextField(blank=True, default="", editable=False)

    class Meta:
        ordering = ["-updated_at"]
        indexes = [models.Index(fields=["teacher", "-updated_at"])]

    def __str__(self):
        return self.title
