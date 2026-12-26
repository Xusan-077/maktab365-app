"""Foydalanuvchi faolligi. Access token qisqa (15 daqiqa) — kirgan odam saytdan foydalanganda
har safar yangi refresh yozuvi (`OutstandingToken`) paydo bo'ladi va u o'chirilmaydi. Shuning
uchun «oxirgi faollik» va kunlik faol foydalanuvchilar shu yozuvlardan olinadi (`last_login`
faqat kirish paytida yangilanadi)."""

from datetime import date
from zoneinfo import ZoneInfo

from django.conf import settings
from django.db.models import OuterRef, Subquery
from django.db.models.functions import TruncDate
from rest_framework_simplejwt.token_blacklist.models import OutstandingToken


def last_active_subquery() -> Subquery:
    return Subquery(
        OutstandingToken.objects.filter(user=OuterRef("pk"), created_at__isnull=False)
        .order_by("-created_at")
        .values("created_at")[:1]
    )


def active_days(start: date, end: date) -> set[tuple]:
    """`(user_id, mahalliy kun)` juftliklari; o'chirilgan va bloklanganlar kirmaydi."""
    return set(
        OutstandingToken.objects.filter(user__is_active=True, user__deleted_at__isnull=True)
        .annotate(day=TruncDate("created_at", tzinfo=ZoneInfo(settings.LOCAL_TIME_ZONE)))
        .filter(day__gte=start, day__lte=end)
        .values_list("user_id", "day")
        .distinct()
    )
