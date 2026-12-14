"""Hududlar (MHOBT/SOATO seed'i) va maktablar (admin qo'shadi yoki import qiladi)."""

from django.db import models

from apps.core.fields import LocalizedTextField
from apps.core.models import TimeStampedModel, UUIDModel

SCHOOL_NUMBER_MAX = 9999
SCHOOL_NAME_MAX = 200


class Region(models.Model):
    """Viloyat, Qoraqalpog'iston Respublikasi yoki Toshkent shahri. `code` — MHOBT kodi."""

    code = models.PositiveIntegerField(primary_key=True)
    name = LocalizedTextField()

    class Meta:
        ordering = ["code"]

    def __str__(self):
        return self.name.get("uz", str(self.code))


class DistrictKind(models.TextChoices):
    DISTRICT = "district", "District"
    CITY = "city", "City"


class District(models.Model):
    """Tuman yoki viloyat ahamiyatidagi shahar. `code` — MHOBT kodi."""

    code = models.PositiveIntegerField(primary_key=True)
    region = models.ForeignKey(Region, on_delete=models.PROTECT, related_name="districts")
    kind = models.CharField(max_length=8, choices=DistrictKind.choices)
    name = LocalizedTextField()

    class Meta:
        ordering = ["code"]

    def __str__(self):
        return self.name.get("uz", str(self.code))


class School(UUIDModel, TimeStampedModel):
    district = models.ForeignKey(District, on_delete=models.PROTECT, related_name="schools")
    number = models.PositiveSmallIntegerField()
    name = models.CharField(max_length=SCHOOL_NAME_MAX, blank=True, default="")

    class Meta:
        ordering = ["district_id", "number"]
        constraints = [
            models.UniqueConstraint(
                fields=["district", "number"], name="school_number_per_district"
            )
        ]

    def __str__(self):
        return f"{self.district_id}/{self.number}"
