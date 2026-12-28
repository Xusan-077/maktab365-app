from datetime import datetime
from zoneinfo import ZoneInfo

from django.conf import settings
from django.db import transaction
from django.utils import timezone

from apps.accounts import audit

from .models import Season, SeasonChoice, SiteSettings

FIELDS = ("season", "effects_enabled")
_SEASONS = (Season.WINTER, Season.SPRING, Season.SUMMER, Season.AUTUMN)


def season_at(moment: datetime) -> Season:
    """Toshkent oyi bo'yicha: 12, 1, 2 — qish; 3–5 — bahor; 6–8 — yoz; 9–11 — kuz."""
    month = moment.astimezone(ZoneInfo(settings.LOCAL_TIME_ZONE)).month
    return _SEASONS[month % 12 // 3]


def current_season(site: SiteSettings) -> Season:
    if site.season == SeasonChoice.AUTO:
        return season_at(timezone.now())
    return Season(site.season)


@transaction.atomic
def update_settings(actor, data: dict, request=None) -> SiteSettings:
    SiteSettings.objects.get_or_create(pk=SiteSettings.SINGLETON_PK)
    site = SiteSettings.objects.select_for_update().get(pk=SiteSettings.SINGLETON_PK)
    before = audit.snapshot(site, FIELDS)
    for field, value in data.items():
        setattr(site, field, value)
    site.save()
    after = audit.snapshot(site, FIELDS)
    if after != before:
        audit.record(
            actor, "update", "site_settings", site.pk, before=before, after=after, request=request
        )
    return site
