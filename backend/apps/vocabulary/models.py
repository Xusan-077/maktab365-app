from django.db import models

from apps.content.storage import covers_storage
from apps.core.models import TimeStampedModel, UUIDModel

from . import words

WORD_MAX = 100
TRANSLATION_MAX = 200
POS_MAX = 40
HINT_MAX = 500


class Language(models.TextChoices):
    EN = "en", "English"
    RU = "ru", "Russian"


class Level(models.TextChoices):
    A1 = "A1", "A1"
    A2 = "A2", "A2"
    B1 = "B1", "B1"
    B2 = "B2", "B2"
    C1 = "C1", "C1"
    C2 = "C2", "C2"


class VocabularyWord(UUIDModel, TimeStampedModel):
    """«So'z o'yini» bazasidagi so'z (darslik savollariga bog'liq emas)."""

    language = models.CharField(max_length=2, choices=Language.choices)
    word = models.CharField(max_length=WORD_MAX)
    # Dublikat va qidiruv kaliti: kichik harf, ё→е (`words.normalize`).
    word_key = models.CharField(max_length=WORD_MAX, editable=False)
    translation = models.CharField(max_length=TRANSLATION_MAX)
    level = models.CharField(max_length=2, choices=Level.choices)
    part_of_speech = models.CharField(max_length=POS_MAX, blank=True, default="")
    hint = models.CharField(max_length=HINT_MAX, blank=True, default="")
    image = models.FileField(upload_to="images/", blank=True, storage=covers_storage)
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = "vocabulary_words"
        ordering = ["language", "word_key"]
        constraints = [
            models.UniqueConstraint(fields=["language", "word_key"], name="vocabulary_word_unique"),
        ]
        indexes = [models.Index(fields=["language", "level"], name="vocabulary_lang_level")]

    def __str__(self):
        return f"{self.language}: {self.word}"

    def save(self, *args, **kwargs):
        self.word = words.clean(self.word)
        self.word_key = words.normalize(self.word)
        if (fields := kwargs.get("update_fields")) is not None and "word" in fields:
            kwargs["update_fields"] = {*fields, "word_key"}
        super().save(*args, **kwargs)
