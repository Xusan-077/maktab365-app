from datetime import timedelta

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import Profile, Role, User
from apps.schools.models import District, Region, School
from apps.schools.services import import_schools

pytestmark = pytest.mark.django_db

ONBOARDING = "/api/v1/me/onboarding/"


@pytest.fixture
def district():
    return District.objects.order_by("code").first()


@pytest.fixture
def other_district(district):
    return District.objects.exclude(region=district.region).order_by("code").first()


def client_for(role=Role.STUDENT, email="s@example.com"):
    user = User.objects.create_user(email=email, role=role)
    client = APIClient()
    client.force_authenticate(user)
    return client, user


def payload(district, **extra):
    return {
        "role": "student",
        "display_name": "Ali Valiyev",
        "grade": 5,
        "class_letter": "A",
        "district": district.pk,
        "school_number": 12,
        **extra,
    }


def test_seed_loaded():
    assert Region.objects.count() == 14
    assert District.objects.count() == 206
    assert all(r.districts.exists() for r in Region.objects.all())


def test_regions_public_and_schools_require_auth(district):
    guest = APIClient()
    body = guest.get("/api/v1/regions/").json()
    assert len(body) == 14 and body[0]["districts"][0]["name"]["uz"]
    url = f"/api/v1/districts/{district.pk}/schools/"
    assert guest.get(url).status_code == 401
    client, _ = client_for()
    assert client.get(url).status_code == 200
    assert client.get("/api/v1/districts/1/schools/").status_code == 404


class TestOnboardingSchool:
    def test_unlisted_number_is_pending_then_attached(self, district):
        client, user = client_for()
        profile = client.post(ONBOARDING, payload(district), format="json").json()["profile"]
        assert profile["school"] is None and profile["school_number"] == 12
        assert profile["needs_school"] is False
        assert import_schools("12;Ixtisoslashgan", district)["created"] == 1
        saved = Profile.objects.get(user=user)
        assert saved.school.number == 12 and saved.school_number is None

    def test_listed_number_links_immediately(self, district):
        school = School.objects.create(district=district, number=12)
        client, _ = client_for()
        profile = client.post(ONBOARDING, payload(district), format="json").json()["profile"]
        assert profile["school"]["id"] == str(school.pk)

    def test_school_must_belong_to_district(self, district, other_district):
        school = School.objects.create(district=other_district, number=1)
        client, _ = client_for()
        data = payload(district, school_id=str(school.pk))
        response = client.post(ONBOARDING, data, format="json")
        assert "school_id" in response.json()["details"]

    @pytest.mark.parametrize("letter", ["Z", "O'", "G'", "Sh", "Ch", "Ng"])
    def test_uzbek_alphabet_letters(self, district, letter):
        client, user = client_for()
        response = client.post(ONBOARDING, payload(district, class_letter=letter), format="json")
        assert response.status_code == 200, response.json()
        assert Profile.objects.get(user=user).class_letter == letter

    @pytest.mark.parametrize(
        ("extra", "field"),
        [
            ({"school_number": None}, "school_id"),
            ({"class_letter": "W"}, "class_letter"),
            ({"display_name": "Ali"}, "display_name"),
            ({"district": 1}, "district"),
        ],
    )
    def test_validation(self, district, extra, field):
        client, _ = client_for()
        data = {**payload(district), **extra}
        response = client.post(ONBOARDING, data, format="json")
        assert response.status_code == 400
        assert field in response.json()["details"]


class TestNeedsSchool:
    def test_old_user_is_asked_once(self, district):
        client, user = client_for()
        Profile.objects.create(user=user, grade=5, onboarded_at=timezone.now())
        assert client.get("/api/v1/me/").json()["profile"]["needs_school"] is True
        response = client.post(ONBOARDING, payload(district), format="json")
        assert response.json()["profile"]["needs_school"] is False
        # Birinchi to'ldirish (sinf o'zgarsa ham emas, o'sha qolsa) qulflamaydi.
        assert response.json()["profile"]["school_locked_until"] is None

    def test_staff_is_never_asked(self):
        client, user = client_for(Role.ADMIN)
        Profile.objects.create(user=user, onboarded_at=timezone.now())
        assert client.get("/api/v1/me/").json()["profile"]["needs_school"] is False


class TestChangeLock:
    def test_one_change_per_30_days(self, district):
        client, user = client_for()
        client.post(ONBOARDING, payload(district), format="json")

        first = client.patch("/api/v1/me/", {"grade": 6}, format="json")
        assert first.status_code == 200
        assert first.json()["profile"]["school_locked_until"]

        for response in (
            client.patch("/api/v1/me/", {"grade": 7}, format="json"),
            client.post(ONBOARDING, payload(district, grade=6, school_number=13), format="json"),
        ):
            assert response.status_code == 409
            assert response.json()["code"] == "school_change_locked"
        assert Profile.objects.get(user=user).school_number == 12

        # O'sha qiymatlarni qayta yuborish va boshqa maydonlar qulfga tushmaydi.
        same = client.post(ONBOARDING, payload(district, grade=6), format="json")
        assert same.status_code == 200
        assert client.patch("/api/v1/me/", {"locale": "ru"}, format="json").status_code == 200

        Profile.objects.filter(user=user).update(
            school_changed_at=timezone.now() - timedelta(days=31)
        )
        assert client.patch("/api/v1/me/", {"grade": 7}, format="json").status_code == 200

    def test_approval_is_not_a_change(self, district):
        client, user = client_for()
        client.post(ONBOARDING, payload(district), format="json")
        School.objects.create(district=district, number=12)
        response = client.post(ONBOARDING, payload(district), format="json")
        assert response.json()["profile"]["school_locked_until"] is None


class TestAdmin:
    def test_students_and_teachers_are_forbidden(self):
        for role, email in ((Role.STUDENT, "a@x.uz"), (Role.TEACHER, "b@x.uz")):
            client, _ = client_for(role, email)
            assert client.get("/api/v1/admin/schools/").status_code == 403
            assert client.get("/api/v1/admin/schools/pending/").status_code == 403

    def test_pending_approve_and_reject(self, district):
        student, user = client_for()
        student.post(ONBOARDING, payload(district), format="json")
        admin, _ = client_for(Role.ADMIN, "adm@x.uz")
        pending = admin.get("/api/v1/admin/schools/pending/").json()
        assert [(p["number"], p["users"]) for p in pending] == [(12, 1)]

        body = {"district": district.pk, "number": 12}
        url = "/api/v1/admin/schools/pending/"
        assert admin.post(f"{url}reject/", body, format="json").json() == {"users": 1}
        assert student.get("/api/v1/me/").json()["profile"]["needs_school"] is True

        refilled = student.post(ONBOARDING, payload(district), format="json").json()
        assert refilled["profile"]["school_locked_until"] is None
        approved = admin.post(f"{url}approve/", body, format="json").json()
        assert approved["students"] == 1
        assert admin.get(url).json() == []
        deleted = admin.delete(f"/api/v1/admin/schools/{approved['id']}/")
        assert deleted.status_code == 409 and deleted.json()["code"] == "school_in_use"

    def test_list_counts_search_and_users(self, district, other_district):
        admin, _ = client_for(Role.ADMIN, "adm@x.uz")
        empty = School.objects.create(district=district, number=1)
        full = School.objects.create(district=other_district, number=349, name="Ziyo")
        for email, role in (("a@x.uz", Role.STUDENT), ("b@x.uz", Role.TEACHER)):
            user = User.objects.create_user(email=email, role=role)
            Profile.objects.update_or_create(
                user=user, defaults={"district": other_district, "school": full}
            )
        url = "/api/v1/admin/schools/"

        def ids(**params):
            return [row["id"] for row in admin.get(url, params).json()["results"]]

        assert ids(ordering="-students") == [str(full.pk), str(empty.pk)]
        row = admin.get(url, {"search": "349-maktab"}).json()["results"][0]
        assert (row["students"], row["teachers"]) == (2, 1)
        assert ids(search="ziyo") == ids(region=other_district.region_id) == [str(full.pk)]
        assert ids(search=f"1 {district.name['uz']}") == [str(empty.pk)]

        users = "/api/v1/admin/users/"
        found = admin.get(users, {"school": full.pk}).json()["results"]
        assert {r["email"] for r in found} == {"a@x.uz", "b@x.uz"}
        assert admin.get(users, {"school": empty.pk}).json()["count"] == 0
        assert admin.get(users, {"school": "x"}).status_code == 400

    def test_search_apostrophe(self):
        admin, _ = client_for(Role.ADMIN, "adm@x.uz")
        sirgali = District.objects.get(name__uz__startswith="Sirg")
        School.objects.create(district=sirgali, number=7)
        found = admin.get("/api/v1/admin/schools/", {"search": "sirg'ali"}).json()
        assert found["count"] == 1

    def test_crud_and_import(self, district):
        admin, _ = client_for(Role.ADMIN, "adm@x.uz")
        created = admin.post(
            "/api/v1/admin/schools/", {"district": district.pk, "number": 1}, format="json"
        )
        assert created.status_code == 201
        url = f"/api/v1/admin/schools/{created.json()['id']}/"
        assert admin.patch(url, {"name": "Yangi"}, format="json").json()["name"] == "Yangi"
        assert admin.delete(url).status_code == 204

        text = f"{district.pk};2;Ikkinchi\n{district.pk};3\n999;4"
        bad = admin.post("/api/v1/admin/schools/import/", {"text": text}, format="json").json()
        assert bad["errors"] == [{"line": 3, "code": "district_invalid"}]
        assert School.objects.count() == 0

        body = {"text": "2;Ikkinchi\n3", "district": district.pk, "dry_run": True}
        dry = admin.post("/api/v1/admin/schools/import/", body, format="json").json()
        assert dry["created"] == 2 and School.objects.count() == 0
        done = admin.post(
            "/api/v1/admin/schools/import/", {**body, "dry_run": False}, format="json"
        ).json()
        assert done["created"] == 2 and School.objects.count() == 2
