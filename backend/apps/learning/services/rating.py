"""Reyting: viloyat → tuman → maktab → sinf → o'quvchilar.

Birlik balli — eng yaxshi N o'quvchining XP yig'indisi (katta maktab soni bilan yutmasin).
Qatnashchi: faol o'quvchi, tumani to'ldirilgan. Maktabi hali tasdiqlanmagan o'quvchi
viloyat va tuman ballida bor, maktab va sinfda yo'q. Ro'yxatlar qisqa muddat keshlanadi.
"""

from collections import Counter
from zoneinfo import ZoneInfo

from django.conf import settings
from django.core.cache import cache
from django.db.models import Q, Sum
from django.db.models.functions import Coalesce
from django.utils import timezone

from apps.accounts.models import Profile, Role
from apps.schools.models import District, Region, School

CACHE_SECONDS = 300
TOP_AREA = 100
TOP_SCHOOL = 20
MONTH = "month"
ALL = "all"
PERIODS = (MONTH, ALL)


def public_name(display_name: str) -> str:
    """«Ism F.». Ism-familiyaga o'xshamasa (login, email, telefon) — bo'sh."""
    words = display_name.split()
    if len(words) < 2 or any(c.isdigit() or c in "@_" for c in display_name):
        return ""
    return f"{words[0]} {words[1][0].upper()}."


def month_start():
    now = timezone.localtime(timezone=ZoneInfo(settings.LOCAL_TIME_ZONE))
    return now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)


def _scores(period: str, fields: tuple, **filters):
    """O'quvchi bo'yicha XP, ko'pdan kamga."""
    since = Q(user__xp_events__created_at__gte=month_start()) if period == MONTH else Q()
    return (
        Profile.objects.filter(
            user__role=Role.STUDENT,
            user__is_active=True,
            user__deleted_at__isnull=True,
            district__isnull=False,
            **filters,
        )
        .values("user_id", *fields)
        .annotate(xp=Coalesce(Sum("user__xp_events__amount", filter=since), 0))
        .order_by("-xp", "user_id")
    )


def _totals(rows, fields: tuple, top: int) -> dict:
    """Kalit → (eng yaxshi `top` ta XP yig'indisi, o'quvchilar soni)."""
    totals, counted = Counter(), Counter()
    for row in rows:
        key = tuple(row[field] for field in fields)
        counted[key] += 1
        if counted[key] <= top:
            totals[key] += row["xp"]
    return {key: (totals[key], count) for key, count in counted.items()}


def _ranked(rows: list[dict]) -> list[dict]:
    """Ball bo'yicha tartib; teng ballga teng o'rin (1, 1, 3)."""
    rows.sort(key=lambda row: (-row["score"], row["sort"]))
    for index, row in enumerate(rows):
        same = index and rows[index - 1]["score"] == row["score"]
        row["rank"] = rows[index - 1]["rank"] if same else index + 1
    return rows


def _unit(key, totals: dict, sort, **extra) -> dict:
    score, students = totals.get(key if isinstance(key, tuple) else (key,), (0, 0))
    return {"key": key, "score": score, "students": students, "sort": sort, **extra}


def _cached(name: str, build) -> list[dict]:
    return cache.get_or_set(f"rating:{name}", build, CACHE_SECONDS)


def regions(period: str) -> list[dict]:
    def build():
        fields = ("district__region_id",)
        totals = _totals(_scores(period, fields), fields, TOP_AREA)
        return _ranked([_unit(r.code, totals, r.code, name=r.name) for r in Region.objects.all()])

    return _cached(f"{period}:regions", build)


def districts(period: str, region: int) -> list[dict]:
    def build():
        fields = ("district_id",)
        rows = _scores(period, fields, district__region_id=region)
        totals = _totals(rows, fields, TOP_AREA)
        return _ranked(
            [
                _unit(d.code, totals, d.code, name=d.name)
                for d in District.objects.filter(region_id=region)
            ]
        )

    return _cached(f"{period}:region:{region}", build)


def schools(period: str, district: int) -> list[dict]:
    def build():
        fields = ("school_id",)
        totals = _totals(_scores(period, fields, school__district_id=district), fields, TOP_SCHOOL)
        return _ranked(
            [
                _unit(s.pk, totals, s.number, number=s.number, title=s.name)
                for s in School.objects.filter(district_id=district)
            ]
        )

    return _cached(f"{period}:district:{district}", build)


def classes(period: str, school) -> list[dict]:
    def build():
        fields = ("grade", "class_letter")
        rows = _scores(period, fields, school_id=school, grade__isnull=False).exclude(
            class_letter=""
        )
        totals = _totals(rows, fields, TOP_SCHOOL)
        return _ranked(
            [_unit(key, totals, key, grade=key[0], class_letter=key[1]) for key in totals]
        )

    return _cached(f"{period}:school:{school}", build)


def students(period: str, school, grade: int, class_letter: str) -> list[dict]:
    def build():
        rows = _scores(
            period,
            ("display_name",),
            school_id=school,
            grade=grade,
            class_letter=class_letter,
        )
        return _ranked(
            [
                {
                    "key": row["user_id"],
                    "score": row["xp"],
                    "title": public_name(row["display_name"]),
                    "sort": (public_name(row["display_name"]), str(row["user_id"])),
                }
                for row in rows
            ]
        )

    return _cached(f"{period}:class:{school}:{grade}:{class_letter}", build)


def standing(rows: list[dict], key) -> dict | None:
    return next(
        ({"rank": row["rank"], "score": row["score"]} for row in rows if row["key"] == key), None
    )
