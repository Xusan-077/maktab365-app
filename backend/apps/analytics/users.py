"""Admin «Foydalanuvchilar → Analitika»: o'sish, faollik, taqsimotlar va eng faollar. Faqat o'qiydi.

Taqsimotlar bloklanmagan foydalanuvchilar bo'yicha (bosh sahifadagi jami bilan bir xil). Faol —
davrda saytga kirgan (`accounts.activity`)."""

from collections import Counter, defaultdict
from datetime import datetime, time, timedelta
from zoneinfo import ZoneInfo

from django.conf import settings
from django.contrib.auth.hashers import UNUSABLE_PASSWORD_PREFIX
from django.db.models import Count, Q, Sum

from apps.accounts.activity import active_days
from apps.accounts.models import Identity, Profile, Provider, Role, User
from apps.games.models import GameSession
from apps.learning.models import PdfReadProgress, QuizSession, XpEvent
from apps.presentations.models import PresentationProgress
from apps.schools.models import Region, School

from .overview import _per_day_dt, _window

PERIODS = (7, 30, 90)
DEFAULT_PERIOD = 30
TOP_SCHOOLS = 8
TOP_USERS = 10
METHODS = ("telegram", "google", "email_otp", "password")
FEATURES = ("reading", "quizzes", "games", "presentations")
# Davrda necha xil kun kirgani.
FREQUENCIES = ("1", "2-3", "4-7", "8+")
LEARNERS = (Role.STUDENT, Role.TEACHER)


def _by_method(users) -> list[dict]:
    """Bitta odamda bir nechta usul bo'lishi mumkin — yig'indi jamidan katta bo'lishi tabiiy."""
    linked = dict(
        Identity.objects.filter(user__in=users)
        .exclude(provider=Provider.PASSWORD)
        .values("provider")
        .annotate(n=Count("user", distinct=True))
        .values_list("provider", "n")
    )
    linked["password"] = users.exclude(
        Q(password="") | Q(password__startswith=UNUSABLE_PASSWORD_PREFIX)
    ).count()
    return [{"method": method, "users": linked.get(method, 0)} for method in METHODS]


def _by_feature(users, start) -> list[dict]:
    """Jarayon yozuvida faqat oxirgi vaqt bor — davr bugun tugagani uchun shu yetarli."""
    since = datetime.combine(start, time.min, tzinfo=ZoneInfo(settings.LOCAL_TIME_ZONE))
    used = {
        "reading": PdfReadProgress.objects.filter(updated_at__gte=since),
        "quizzes": QuizSession.objects.filter(updated_at__gte=since),
        "games": GameSession.objects.filter(started_at__gte=since),
        "presentations": PresentationProgress.objects.filter(updated_at__gte=since),
    }
    return [
        {
            "feature": key,
            "users": used[key].filter(user__in=users).values("user").distinct().count(),
        }
        for key in FEATURES
    ]


def _by_frequency(days_per_user: Counter) -> list[dict]:
    def bucket(days: int) -> str:
        if days == 1:
            return "1"
        if days <= 3:
            return "2-3"
        return "4-7" if days <= 7 else "8+"

    counts = Counter(bucket(days) for days in days_per_user.values())
    return [{"bucket": key, "users": counts[key]} for key in FREQUENCIES]


def _by_grade(users) -> list[dict]:
    counts = dict(
        users.filter(role=Role.STUDENT)
        .values("profile__grade")
        .annotate(n=Count("pk"))
        .values_list("profile__grade", "n")
    )
    return [{"grade": grade, "users": counts.get(grade, 0)} for grade in (*range(1, 12), None)]


def _places(users, active: set) -> tuple[list[dict], list[dict]]:
    """Viloyatlar (hududsizlar oxirida) va eng faol maktablar."""
    regions, schools = defaultdict(lambda: [0, 0]), defaultdict(lambda: [0, 0])
    for user_id, region, school in users.filter(role__in=LEARNERS).values_list(
        "pk", "profile__district__region_id", "profile__school_id"
    ):
        for table, key in ((regions, region), (schools, school)):
            table[key][0] += 1
            table[key][1] += user_id in active
    schools.pop(None, None)

    names = Region.objects.in_bulk([code for code in regions if code is not None])
    by_region = [
        {"code": code, "name": names[code].name if code else None, "users": n, "active": a}
        for code, (n, a) in regions.items()
    ]
    by_region.sort(key=lambda row: (row["code"] is None, -row["users"], row["code"] or 0))

    best = sorted(
        ((pk, counts) for pk, counts in schools.items() if counts[1] > 0),
        key=lambda item: (-item[1][1], -item[1][0], str(item[0])),
    )
    best = best[:TOP_SCHOOLS]
    found = School.objects.select_related("district").in_bulk([pk for pk, _ in best])
    top_schools = [
        {
            "id": pk,
            "number": found[pk].number,
            "name": found[pk].name,
            "district": found[pk].district.name,
            "users": n,
            "active": a,
        }
        for pk, (n, a) in best
    ]
    return by_region, top_schools


def _top_users(users, days_per_user: Counter, start) -> list[dict]:
    """Ko'p kun kirgan o'quvchi va o'qituvchilar; tenglarda — davrdagi XP bo'yicha."""
    since = datetime.combine(start, time.min, tzinfo=ZoneInfo(settings.LOCAL_TIME_ZONE))
    learners = set(users.filter(role__in=LEARNERS).values_list("pk", flat=True))
    xp = dict(
        XpEvent.objects.filter(created_at__gte=since)
        .values("user")
        .annotate(n=Sum("amount"))
        .values_list("user", "n")
    )
    ranked = sorted(
        (pk for pk in days_per_user if pk in learners),
        key=lambda pk: (-days_per_user[pk], -xp.get(pk, 0), str(pk)),
    )[:TOP_USERS]
    profiles = {p.user_id: p for p in Profile.objects.filter(user__in=ranked)}
    found = User.objects.in_bulk(ranked)
    empty = Profile()
    rows = []
    for pk in ranked:
        profile = profiles.get(pk, empty)
        rows.append(
            {
                "id": pk,
                "display_name": profile.display_name,
                "email": found[pk].email,
                "phone": profile.phone or profile.contact_phone,
                "avatar_url": profile.avatar_url,
                "role": found[pk].role,
                "grade": profile.grade,
                "active_days": days_per_user[pk],
                "xp": xp.get(pk, 0),
            }
        )
    return rows


def dashboard(days: int = DEFAULT_PERIOD) -> dict:
    start, end = _window(days)
    prev_start, prev_end = start - timedelta(days=days), start - timedelta(days=1)
    users = User.objects.filter(is_active=True)
    learners = users.filter(role__in=LEARNERS)

    pairs = active_days(start, end)
    active_per_day = Counter(day for _, day in pairs)
    days_per_user = Counter(user_id for user_id, _ in pairs)
    signups = _per_day_dt(User.objects.all(), "date_joined", start, end)
    prev_signups = _per_day_dt(User.objects.all(), "date_joined", prev_start, prev_end)

    roles = dict(users.values("role").annotate(n=Count("pk")).values_list("role", "n"))
    by_region, top_schools = _places(users, set(days_per_user))
    return {
        "days": days,
        "totals": {
            "users": sum(roles.values()),
            "blocked": User.objects.filter(is_active=False).count(),
            "learners": learners.count(),
            "onboarded": learners.filter(profile__onboarded_at__isnull=False).count(),
            "avg_daily_active": round(len(pairs) / days, 1),
        },
        "period": {"signups": sum(signups.values()), "active": len(days_per_user)},
        "previous": {
            "signups": sum(prev_signups.values()),
            "active": len({user_id for user_id, _ in active_days(prev_start, prev_end)}),
        },
        "daily": [
            {"day": day, "signups": signups.get(day, 0), "active": active_per_day[day]}
            for day in (start + timedelta(days=i) for i in range(days))
        ],
        "by_role": [{"role": role, "users": roles.get(role, 0)} for role in Role.values],
        "by_method": _by_method(users),
        "by_feature": _by_feature(users, start),
        "by_frequency": _by_frequency(days_per_user),
        "by_grade": _by_grade(users),
        "by_region": by_region,
        "top_schools": top_schools,
        "top_users": _top_users(users, days_per_user, start),
    }
