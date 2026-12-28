from django.db import models


class Season(models.TextChoices):
    WINTER = "winter"
    SPRING = "spring"
    SUMMER = "summer"
    AUTUMN = "autumn"


class SeasonChoice(models.TextChoices):
    AUTO = "auto"
    WINTER = "winter"
    SPRING = "spring"
    SUMMER = "summer"
    AUTUMN = "autumn"


class SiteSettings(models.Model):
    """Sayt sozlamalari: bazada faqat bitta qator (`pk=1`)."""

    SINGLETON_PK = 1

    id = models.PositiveSmallIntegerField(primary_key=True, default=SINGLETON_PK, editable=False)
    season = models.CharField(max_length=8, choices=SeasonChoice.choices, default=SeasonChoice.AUTO)
    effects_enabled = models.BooleanField(default=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.CheckConstraint(condition=models.Q(id=1), name="site_settings_singleton")
        ]

    def __str__(self) -> str:
        return "SiteSettings"

    @classmethod
    def load(cls) -> "SiteSettings":
        """Yozuv hali yo'q bo'lsa — saqlanmagan standart qiymatlar (GET bazaga yozmaydi)."""
        return cls.objects.filter(pk=cls.SINGLETON_PK).first() or cls()
