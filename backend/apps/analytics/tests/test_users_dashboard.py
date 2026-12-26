"""«Foydalanuvchilar → Analitika» (`GET admin/dashboard/users/`)."""

from datetime import timedelta

import pytest
from django.utils import timezone
from rest_framework.test import APIClient
from rest_framework_simplejwt.token_blacklist.models import OutstandingToken

from apps.accounts.models import Identity, Profile, User
from apps.accounts.services import delete_account
from apps.content.tests.test_admin_api import client_as
from apps.learning.models import XpEvent
from apps.schools.models import District, School

URL = "/api/v1/admin/dashboard/users/"
pytestmark = pytest.mark.django_db


def visit(user, days_ago=0):
    at = timezone.now() - timedelta(days=days_ago)
    OutstandingToken.objects.create(
        user=user,
        jti=f"{user.pk}-{days_ago}"[-60:],
        token="x",
        created_at=at,
        expires_at=at + timedelta(days=30),
    )


def learner(email, **profile):
    user = User.objects.create_user(email=email)
    Profile.objects.update_or_create(user=user, defaults=profile)
    return user


def get(days=7):
    return client_as("admin").get(URL, {"days": days}).json()


@pytest.mark.parametrize(
    ("role", "expected"),
    [("anon", 401), ("student", 403), ("teacher", 403), ("editor", 403), ("admin", 200)],
)
def test_only_admin(role, expected):
    client = APIClient() if role == "anon" else client_as(role)
    assert client.get(URL).status_code == expected


def test_activity_counts_people_not_visits():
    ali, vali = learner("ali@example.com"), learner("vali@example.com")
    visit(ali)
    visit(ali, 2)
    visit(vali, 9)  # oldingi davr
    XpEvent.objects.create(user=ali, amount=15)

    data = get()
    assert len(data["daily"]) == 7
    assert data["period"]["active"] == 1 and data["previous"]["active"] == 1
    assert data["daily"][-1]["active"] == 1 and data["daily"][-3]["active"] == 1
    assert {r["bucket"]: r["users"] for r in data["by_frequency"]}["2-3"] == 1
    assert [(r["email"], r["active_days"], r["xp"]) for r in data["top_users"]] == [
        ("ali@example.com", 2, 15)
    ]


def test_deleted_and_blocked_users_are_not_active():
    gone, blocked = learner("gone@example.com"), learner("blocked@example.com")
    visit(gone)
    visit(blocked)
    delete_account(gone)
    User.objects.filter(pk=blocked.pk).update(is_active=False)

    data = get()
    assert data["period"]["active"] == 0 and data["top_users"] == []
    assert data["totals"]["blocked"] == 1
    assert data["totals"]["users"] == sum(r["users"] for r in data["by_role"])


def test_distributions():
    district = District.objects.select_related("region").first()
    school = School.objects.create(district=district, number=321)
    ali = learner(
        "ali@example.com",
        grade=7,
        district=district,
        school=school,
        onboarded_at=timezone.now(),
    )
    learner("vali@example.com")
    idle = School.objects.create(district=district, number=322)
    learner("idle@example.com", school=idle, grade=8, district=district)
    Identity.objects.create(user=ali, provider="telegram", provider_uid="1")
    visit(ali)

    data = get()
    grades = {r["grade"]: r["users"] for r in data["by_grade"]}
    assert grades[7] == 1 and grades[None] == 1 and len(grades) == 12
    assert data["by_region"][0]["code"] == district.region_id
    assert data["by_region"][0]["active"] == 1
    assert data["by_region"][-1] == {"code": None, "name": None, "users": 1, "active": 0}
    assert [(s["number"], s["users"], s["active"]) for s in data["top_schools"]] == [(321, 1, 1)]
    assert {r["method"]: r["users"] for r in data["by_method"]}["telegram"] == 1
    assert data["totals"]["learners"] == 3 and data["totals"]["onboarded"] == 1


def test_invalid_period_falls_back():
    assert get(3)["days"] == 30
