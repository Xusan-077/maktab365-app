from django.db.models import Sum
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework.exceptions import NotFound
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import Profile, Role
from apps.core.pagination import DefaultPagination
from apps.schools.models import District, Region, School

from .models import XpEvent
from .rating_serializers import (
    LeadersQuerySerializer,
    LeadersSerializer,
    RatingQuerySerializer,
    RatingSerializer,
)
from .services import rating

EMPTY_ROW = {
    "students": None,
    "name": None,
    "number": None,
    "title": "",
    "grade": None,
    "class_letter": "",
    "total_xp": None,
}


def _get(queryset, **lookup):
    obj = queryset.filter(**lookup).first()
    if obj is None:
        raise NotFound()
    return obj


def _resolve(query: dict) -> tuple:
    """So'rov → (daraja, qatorlar, yo'l). Eng chuqur parametr darajani belgilaydi."""
    period = query["period"]
    path = {"region": None, "district": None, "school": None}
    if school_id := query.get("school"):
        school = _get(School.objects.select_related("district__region"), pk=school_id)
        path = {"region": school.district.region, "district": school.district, "school": school}
        if "grade" in query:
            rows = rating.students(period, school.pk, query["grade"], query["class_letter"])
            return "students", rows, path
        return "classes", rating.classes(period, school.pk), path
    if code := query.get("district"):
        district = _get(District.objects.select_related("region"), pk=code)
        path.update(region=district.region, district=district)
        return "schools", rating.schools(period, district.pk), path
    if code := query.get("region"):
        path["region"] = _get(Region.objects, pk=code)
        return "districts", rating.districts(period, code), path
    return "regions", rating.regions(period), path


def _my_profile(user) -> Profile | None:
    profile = Profile.objects.select_related("district", "school").filter(user=user).first()
    return profile if profile and profile.school_id else None


def _me(period: str, user, profile: Profile | None) -> dict | None:
    """O'z maktabi; o'quvchida — sinfi va o'zi ham."""
    if profile is None:
        return None
    school = profile.school
    me = {
        "region": profile.district.region_id,
        "district": profile.district_id,
        "school": school.pk,
        "grade": profile.grade,
        "class_letter": profile.class_letter,
        "school_standing": rating.standing(rating.schools(period, school.district_id), school.pk),
        "class_standing": None,
        "student_standing": None,
    }
    if user.role == Role.STUDENT and profile.grade and profile.class_letter:
        key = (profile.grade, profile.class_letter)
        me["class_standing"] = rating.standing(rating.classes(period, school.pk), key)
        rows = rating.students(period, school.pk, *key)
        me["student_standing"] = rating.standing(rows, user.pk)
    return me


def _mine(level: str, user, profile: Profile | None, path: dict):
    """Joriy darajadagi «meniki» kaliti."""
    if profile is None:
        return None
    if level == "regions":
        return profile.district.region_id
    if level == "districts":
        return profile.district_id
    if level == "schools":
        return profile.school_id
    if path["school"].pk != profile.school_id:
        return None
    return (profile.grade, profile.class_letter) if level == "classes" else user.pk


def _row(level: str, row: dict, mine, total_xp: dict) -> dict:
    key = row["key"]
    if level == "students":
        identifier, extra = "", {"total_xp": total_xp.get(key, 0)}
    elif level == "classes":
        identifier, extra = f"{key[0]}-{key[1]}", {}
    else:
        identifier, extra = str(key), {}
    fields = {name: row.get(name, default) for name, default in EMPTY_ROW.items()}
    return {
        **fields,
        **extra,
        "id": identifier,
        "rank": row["rank"],
        "score": row["score"],
        "is_mine": key == mine,
    }


class RatingView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        operation_id="rating",
        tags=["learning"],
        parameters=[
            RatingQuerySerializer,
            OpenApiParameter("page", int),
            OpenApiParameter("page_size", int),
        ],
        responses=RatingSerializer,
    )
    def get(self, request):
        query = RatingQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        period = query.validated_data["period"]
        level, rows, path = _resolve(query.validated_data)
        paginator = DefaultPagination()
        page = paginator.paginate_queryset(rows, request, view=self)
        profile = _my_profile(request.user)
        mine = _mine(level, request.user, profile, path)
        total_xp = {}
        if level == "students":
            total_xp = dict(
                XpEvent.objects.filter(user_id__in=[row["key"] for row in page])
                .values_list("user_id")
                .annotate(total=Sum("amount"))
            )
        data = {
            "scope": level,
            "period": period,
            "count": len(rows),
            "page": paginator.page.number,
            "page_size": paginator.get_page_size(request),
            "results": [_row(level, row, mine, total_xp) for row in page],
            "path": path,
            "me": _me(period, request.user, profile),
        }
        return Response(RatingSerializer(data).data)


def _home(user) -> dict:
    profile = Profile.objects.select_related("district__region", "school").filter(user=user).first()
    district = profile.district if profile else None
    home = {
        "is_student": user.role == Role.STUDENT,
        "region": district.region if district else None,
        "district": district,
        "school": profile.school if profile else None,
        "school_pending": bool(profile and not profile.school_id and profile.school_number),
        "grade": profile.grade if profile else None,
        "class_letter": profile.class_letter if profile else "",
    }
    return home


def _scope_key(scope: str, home: dict) -> tuple:
    """Doira kaliti yoki yetishmaydigan ma'lumot: (kalit, missing)."""
    if scope == rating.COUNTRY:
        return None, None
    if home["district"] is None:
        return None, "district"
    if scope == rating.REGION:
        return home["region"].code, None
    if scope == rating.DISTRICT:
        return home["district"].code, None
    if home["school"] is None:
        return None, "school_pending" if home["school_pending"] else "school"
    if scope == rating.SCHOOL:
        return home["school"].pk, None
    if not (home["grade"] and home["class_letter"]):
        return None, "class"
    return (home["school"].pk, home["grade"], home["class_letter"]), None


def _areas(scope: str, rows: list[dict]) -> dict:
    if scope == rating.COUNTRY:
        codes = {row["district__region_id"] for row in rows}
        return dict(Region.objects.filter(code__in=codes).values_list("code", "name"))
    if scope == rating.REGION:
        codes = {row["district_id"] for row in rows}
        return dict(District.objects.filter(code__in=codes).values_list("code", "name"))
    return {}


def _leader_row(scope: str, row: dict, user_id, areas: dict, total_xp: dict) -> dict:
    area_code = row.get("district__region_id") or row.get("district_id")
    return {
        "rank": row["rank"],
        "score": row["score"],
        "title": row["title"],
        "total_xp": total_xp.get(row["key"], 0),
        "is_mine": row["key"] == user_id,
        "area": areas.get(area_code),
        "grade": row.get("grade"),
        "class_letter": row.get("class_letter", ""),
    }


class LeadersView(APIView):
    """Doira bo'yicha o'quvchilar: O'zbekiston, viloyatim, tumanim, maktabim, sinfim."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        operation_id="rating_leaders",
        tags=["learning"],
        parameters=[
            LeadersQuerySerializer,
            OpenApiParameter("page", int),
            OpenApiParameter("page_size", int),
        ],
        responses=LeadersSerializer,
    )
    def get(self, request):
        query = LeadersQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        scope, period = query.validated_data["scope"], query.validated_data["period"]
        home = _home(request.user)
        key, missing = _scope_key(scope, home)
        data = {"scope": scope, "period": period, "missing": missing, "home": home}
        board = [] if missing else rating.leaders(period, scope, key)
        paginator = DefaultPagination()
        rows = paginator.paginate_queryset(board, request, view=self)
        total_xp = dict(
            XpEvent.objects.filter(user_id__in=[row["key"] for row in rows])
            .values_list("user_id")
            .annotate(total=Sum("amount"))
        )
        areas = _areas(scope, rows)
        data.update(
            count=len(board),
            page=paginator.page.number,
            page_size=paginator.get_page_size(request),
            results=[_leader_row(scope, row, request.user.pk, areas, total_xp) for row in rows],
            me=rating.leader_standing(board, request.user.pk),
        )
        return Response(LeadersSerializer(data).data)
