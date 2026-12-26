from datetime import timedelta

import pytest
from django.core.cache import cache
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import Profile, Role, User
from apps.learning.models import XpEvent
from apps.learning.services import rating
from apps.schools.models import District, School

pytestmark = pytest.mark.django_db

URL = "/api/v1/rating/"


@pytest.fixture(autouse=True)
def _fresh_cache():
    cache.clear()
    yield
    cache.clear()


@pytest.fixture
def school():
    return School.objects.create(district=District.objects.order_by("code").first(), number=1)


def student(school, xp=0, name="Ali Valiyev", letter="A", grade=5, role=Role.STUDENT, days=0):
    index = User.all_objects.count()
    user = User.objects.create_user(email=f"u{index}@example.com", role=role)
    Profile.objects.create(
        user=user,
        display_name=name,
        district=school.district,
        school=school,
        grade=grade,
        class_letter=letter,
    )
    if xp:
        XpEvent.objects.create(user=user, amount=xp, created_at=timezone.now() - timedelta(days))
    return user


def get(user, **params):
    client = APIClient()
    client.force_authenticate(user)
    response = client.get(URL, {"period": "all", **params})
    assert response.status_code == 200, response.content
    return response.json()


@pytest.mark.parametrize(
    ("name", "public"),
    [
        ("Ali valiyev", "Ali V."),
        ("Ali Valiyev Aliyevich", "Ali V."),
        ("Ali", ""),
        ("xusan_99 cool", ""),
        ("a@b.uz x", ""),
        ("+998 901234567", ""),
    ],
)
def test_public_name(name, public):
    assert rating.public_name(name) == public


def test_guest_is_rejected():
    assert APIClient().get(URL).status_code == 401


def test_school_score_counts_best_20(school):
    users = [student(school, xp=10) for _ in range(22)]
    row = get(users[0], district=school.district_id)["results"][0]
    assert (row["score"], row["students"], row["is_mine"]) == (200, 22, True)


def test_area_score_counts_best_100(school):
    users = [student(school, xp=1) for _ in range(102)]
    rows = get(users[0])["results"]
    assert len(rows) == 14
    assert (rows[0]["score"], rows[0]["students"], rows[0]["rank"]) == (100, 102, 1)


def test_drill_down_and_my_standing(school):
    me = student(school, xp=10, name="Ali Valiyev")
    student(school, xp=30, name="Vali Aliyev")
    student(school, xp=100, name="Sami Karimov", letter="B")

    region = school.district.region_id
    districts = get(me, region=region)
    assert districts["scope"] == "districts"
    assert districts["results"][0]["is_mine"] is True
    assert districts["path"]["region"]["code"] == region

    classes = get(me, school=str(school.pk))
    assert [(r["id"], r["score"], r["is_mine"]) for r in classes["results"]] == [
        ("5-B", 100, False),
        ("5-A", 40, True),
    ]
    assert classes["me"]["class_standing"] == {"rank": 2, "score": 40}
    assert classes["me"]["student_standing"] == {"rank": 2, "score": 10}
    assert classes["me"]["school_standing"] == {"rank": 1, "score": 140}

    students = get(me, school=str(school.pk), grade=5, class_letter="A")
    assert [(r["title"], r["rank"], r["is_mine"]) for r in students["results"]] == [
        ("Vali A.", 1, False),
        ("Ali V.", 2, True),
    ]
    assert students["results"][1]["total_xp"] == 10


def test_students_expose_no_private_data(school):
    me = student(school, xp=5, name="Ali Valiyev")
    body = get(me, school=str(school.pk), grade=5, class_letter="A")
    text = str(body["results"])
    assert str(me.pk) not in text and me.email not in text and "Valiyev" not in text
    assert body["results"][0]["id"] == ""


def test_month_ignores_old_xp_but_all_keeps_it(school):
    me = student(school, xp=50, days=62)
    XpEvent.objects.create(user=me, amount=5)
    client = APIClient()
    client.force_authenticate(me)
    month = client.get(URL, {"district": school.district_id}).json()
    assert month["period"] == "month" and month["results"][0]["score"] == 5
    assert get(me, district=school.district_id)["results"][0]["score"] == 55


def test_teachers_pending_and_deleted_are_not_counted(school):
    teacher = student(school, xp=50, role=Role.TEACHER)
    gone = student(school, xp=50)
    User.all_objects.filter(pk=gone.pk).update(deleted_at=timezone.now())
    pending = student(school, xp=7)
    Profile.objects.filter(user=pending).update(school=None, school_number=2)

    body = get(teacher, district=school.district_id)
    assert body["results"][0]["score"] == 0
    assert body["me"]["student_standing"] is None
    assert get(teacher, region=school.district.region_id)["results"][0]["score"] == 7


def test_pagination_and_validation(school):
    me = student(school)
    body = get(me, region=school.district.region_id, page=2, page_size=10)
    assert (body["page"], len(body["results"]), body["count"]) == (2, 6, 16)
    client = APIClient()
    client.force_authenticate(me)
    assert client.get(URL, {"region": 1}).status_code == 404
    assert client.get(URL, {"grade": 5}).status_code == 400
    assert client.get(URL, {"page": 99}).status_code == 404


LEADERS = "/api/v1/rating/leaders/"


def leaders(user, scope, period="all", **params):
    client = APIClient()
    client.force_authenticate(user)
    response = client.get(LEADERS, {"scope": scope, "period": period, **params})
    assert response.status_code == 200, response.content
    return response.json()


def other_school(school):
    district = District.objects.exclude(region_id=school.district.region_id).first()
    return School.objects.create(district=district, number=2)


def test_leaders_scopes_and_my_standing(school):
    far = other_school(school)
    me = student(school, xp=30, name="Ali Valiyev")
    student(school, xp=50, name="Vali Aliyev", letter="B")
    student(far, xp=90, name="Olim Karimov")

    country = leaders(me, "country")
    assert [row["score"] for row in country["results"]] == [90, 50, 30]
    assert country["results"][0]["area"]["uz"] == str(far.district.region)
    assert country["me"] == {"rank": 3, "score": 30, "gap": 20}
    assert country["home"]["school"]["number"] == 1

    region = leaders(me, "region")
    assert region["count"] == 2
    assert region["results"][0]["area"]["uz"] == str(school.district)

    school_board = leaders(me, "school")
    assert [(row["grade"], row["class_letter"]) for row in school_board["results"]] == [
        (5, "B"),
        (5, "A"),
    ]
    mine = leaders(me, "class")
    assert mine["count"] == 1
    assert mine["results"][0]["is_mine"] is True
    assert mine["me"] == {"rank": 1, "score": 30, "gap": None}


def test_leaders_list_every_registered_student(school):
    me = student(school, xp=30)
    newcomer = User.objects.create_user(email="new@example.com")
    Profile.objects.create(user=newcomer, display_name="Yangi Oquvchi")

    country = leaders(newcomer, "country")
    assert [(row["title"], row["score"], row["rank"]) for row in country["results"]] == [
        ("Ali V.", 30, 1),
        ("Yangi O.", 0, 2),
    ]
    assert country["results"][1]["area"] is None
    assert country["me"] == {"rank": 2, "score": 0, "gap": 30}
    assert leaders(me, "region")["count"] == 1


def test_leaders_pages_cover_everyone_once(school):
    users = [student(school, name=f"Ism{chr(65 + i)} Familiya") for i in range(7)]
    student(school, name="")
    pages = [leaders(users[0], "country", page=page, page_size=3) for page in (1, 2, 3)]
    titles = [row["title"] for page in pages for row in page["results"]]
    assert titles == [*(f"Ism{chr(65 + i)} F." for i in range(7)), ""]
    assert [(page["page"], page["count"]) for page in pages] == [(1, 8), (2, 8), (3, 8)]


def test_leaders_show_only_public_fields(school):
    me = student(school, xp=10)
    row = leaders(me, "country")["results"][0]
    assert set(row) == {
        "rank",
        "score",
        "title",
        "total_xp",
        "is_mine",
        "area",
        "grade",
        "class_letter",
    }
    assert row["title"] == "Ali V."


@pytest.mark.parametrize(
    ("profile", "scope", "missing"),
    [
        ({"district": None, "school": None}, "district", "district"),
        ({"school": None}, "school", "school"),
        ({"school": None, "school_number": 7}, "class", "school_pending"),
        ({"class_letter": ""}, "class", "class"),
    ],
)
def test_leaders_report_missing_profile_data(school, profile, scope, missing):
    me = student(school, xp=10)
    Profile.objects.filter(user=me).update(**profile)
    data = leaders(me, scope)
    assert (data["missing"], data["results"], data["me"]) == (missing, [], None)
    assert leaders(me, "country")["missing"] is None


def test_teacher_sees_school_but_has_no_standing(school):
    teacher = student(school, role=Role.TEACHER, grade=None, letter="")
    student(school, xp=10)
    data = leaders(teacher, "school")
    assert (data["count"], data["me"], data["home"]["is_student"]) == (1, None, False)
    assert leaders(teacher, "class")["missing"] == "class"


def test_leaders_validation(school):
    client = APIClient()
    client.force_authenticate(student(school))
    assert client.get(LEADERS, {"scope": "galaxy"}).status_code == 400
    assert APIClient().get(LEADERS).status_code == 401
