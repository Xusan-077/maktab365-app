from datetime import UTC, datetime

import pytest
from django.db import IntegrityError, transaction
from rest_framework.test import APIClient

from apps.accounts.models import AuditLog, Role, User
from apps.site_settings import services
from apps.site_settings.models import SiteSettings

pytestmark = pytest.mark.django_db

URL = "/api/v1/site-settings/"


def client_for(role=None, **extra):
    client = APIClient()
    if role:
        client.force_authenticate(
            User.objects.create_user(email=f"{role}@example.com", role=role, **extra)
        )
    return client


@pytest.fixture
def main_admin():
    return client_for(Role.ADMIN, is_staff=True, is_superuser=True, is_env_admin=True)


@pytest.fixture
def at(monkeypatch):
    def freeze(*args):
        monkeypatch.setattr(services.timezone, "now", lambda: datetime(*args, tzinfo=UTC))

    return freeze


@pytest.mark.parametrize(
    ("month", "season"),
    [
        (1, "winter"),
        (2, "winter"),
        (3, "spring"),
        (4, "spring"),
        (5, "spring"),
        (6, "summer"),
        (7, "summer"),
        (8, "summer"),
        (9, "autumn"),
        (10, "autumn"),
        (11, "autumn"),
        (12, "winter"),
    ],
)
def test_auto_season_by_month(at, month, season):
    at(2026, month, 15)
    assert client_for().get(URL).json() == {
        "season": "auto",
        "current_season": season,
        "effects_enabled": True,
    }


def test_auto_uses_tashkent_time(at):
    at(2026, 2, 28, 18, 59)
    assert client_for().get(URL).json()["current_season"] == "winter"
    at(2026, 2, 28, 19, 0)  # Toshkentda 1-mart 00:00
    assert client_for().get(URL).json()["current_season"] == "spring"


def test_get_does_not_write():
    client_for().get(URL)
    assert not SiteSettings.objects.exists()


def test_main_admin_updates(main_admin, at):
    at(2026, 1, 1)
    response = main_admin.patch(URL, {"season": "summer"}, format="json")
    assert response.status_code == 200
    assert response.json() == {
        "season": "summer",
        "current_season": "summer",
        "effects_enabled": True,
    }
    main_admin.patch(URL, {"effects_enabled": False}, format="json")
    assert client_for().get(URL).json() == {
        "season": "summer",
        "current_season": "summer",
        "effects_enabled": False,
    }
    assert SiteSettings.objects.count() == 1
    log = AuditLog.objects.filter(target_type="site_settings").order_by("created_at").first()
    assert (log.before["season"], log.after["season"]) == ("auto", "summer")


def test_invalid_season(main_admin):
    response = main_admin.patch(URL, {"season": "monsoon"}, format="json")
    assert response.status_code == 400
    assert "season" in response.json()["details"]
    assert not SiteSettings.objects.exists()


@pytest.mark.parametrize(
    ("role", "extra"),
    [
        (Role.STUDENT, {}),
        (Role.TEACHER, {}),
        (Role.EDITOR, {"is_staff": True}),
        # Panelda qo'shilgan admin ham `is_superuser` bo'ladi, lekin asosiy admin emas.
        (Role.ADMIN, {"is_staff": True, "is_superuser": True}),
        (Role.ADMIN, {"is_staff": True, "is_env_admin": True}),
    ],
)
def test_others_forbidden(role, extra):
    client = client_for(role, **extra)
    assert client.patch(URL, {"season": "summer"}, format="json").status_code == 403
    assert client.get(URL).status_code == 200
    assert client.get("/api/v1/me/").json()["is_main_admin"] is False
    assert not SiteSettings.objects.exists()


def test_guest_cannot_update():
    assert client_for().patch(URL, {"season": "summer"}, format="json").status_code == 401


def test_me_marks_main_admin(main_admin):
    assert main_admin.get("/api/v1/me/").json()["is_main_admin"] is True


def test_only_one_row():
    SiteSettings.objects.create()
    with pytest.raises(IntegrityError), transaction.atomic():
        SiteSettings.objects.create(pk=2)
