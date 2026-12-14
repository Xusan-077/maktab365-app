from django.db.models import Count, ProtectedError
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import status
from rest_framework.exceptions import APIException, NotFound
from rest_framework.generics import ListAPIView
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts import audit
from apps.core.permissions import IsRole

from . import services
from .admin_serializers import (
    AdminSchoolSerializer,
    AffectedSerializer,
    PendingDecisionSerializer,
    PendingSchoolSerializer,
    SchoolImportResultSerializer,
    SchoolImportSerializer,
    SchoolNameSerializer,
    SchoolWriteSerializer,
)
from .models import School

TAGS = ["admin"]
IsStaffEditor = IsRole("editor", "admin")
IsAdmin = IsRole("admin")


class SchoolInUse(APIException):
    status_code = status.HTTP_409_CONFLICT
    default_code = "school_in_use"
    default_detail = "Users are attached to this school."


def _schools():
    return School.objects.select_related("district__region").annotate(students=Count("profiles"))


def _get(pk) -> School:
    school = _schools().filter(pk=pk).first()
    if school is None:
        raise NotFound("School not found.")
    return school


def _record(request, action, school):
    audit.record(request.user, action, "school", school.pk, label=str(school), request=request)


class AdminSchoolListView(ListAPIView):
    permission_classes = [IsStaffEditor]
    serializer_class = AdminSchoolSerializer
    filter_backends: list = []

    def get_queryset(self):
        schools = _schools().order_by("district_id", "number")
        district = self.request.query_params.get("district", "")
        if district.isdecimal():
            schools = schools.filter(district_id=int(district))
        return schools

    @extend_schema(
        operation_id="admin_schools_list",
        tags=TAGS,
        parameters=[OpenApiParameter("district", OpenApiTypes.INT, description="Tuman kodi")],
    )
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)

    @extend_schema(
        operation_id="admin_schools_create",
        tags=TAGS,
        request=SchoolWriteSerializer,
        responses={201: AdminSchoolSerializer},
    )
    def post(self, request):
        body = SchoolWriteSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        school, _ = services.save_school(**body.validated_data)
        _record(request, "create", school)
        return Response(AdminSchoolSerializer(_get(school.pk)).data, status=201)


class AdminSchoolDetailView(APIView):
    def get_permissions(self):
        return [IsAdmin() if self.request.method == "DELETE" else IsStaffEditor()]

    @extend_schema(
        operation_id="admin_schools_update",
        tags=TAGS,
        request=SchoolNameSerializer,
        responses=AdminSchoolSerializer,
    )
    def patch(self, request, pk):
        school = _get(pk)
        body = SchoolNameSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        school.name = body.validated_data["name"]
        school.save(update_fields=["name", "updated_at"])
        _record(request, "update", school)
        return Response(AdminSchoolSerializer(school).data)

    @extend_schema(operation_id="admin_schools_destroy", tags=TAGS, responses={204: None})
    def delete(self, request, pk):
        school = _get(pk)
        label = str(school)
        try:
            school.delete()
        except ProtectedError as error:
            raise SchoolInUse() from error
        audit.record(request.user, "delete", "school", pk, label=label, request=request)
        return Response(status=status.HTTP_204_NO_CONTENT)


class AdminSchoolImportView(APIView):
    permission_classes = [IsStaffEditor]

    @extend_schema(
        operation_id="admin_schools_import",
        tags=TAGS,
        summary="Qatorlar: `raqam[;nom]` (tuman berilsa) yoki `tuman_kodi;raqam[;nom]`",
        request=SchoolImportSerializer,
        responses=SchoolImportResultSerializer,
    )
    def post(self, request):
        body = SchoolImportSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        result = services.import_schools(**body.validated_data)
        if not body.validated_data["dry_run"] and not result["errors"]:
            label = f"+{result['created']} ~{result['updated']}"
            audit.record(request.user, "create", "school_import", label=label, request=request)
        return Response(SchoolImportResultSerializer(result).data)


class AdminPendingSchoolView(APIView):
    permission_classes = [IsStaffEditor]

    @extend_schema(
        operation_id="admin_schools_pending",
        tags=TAGS,
        responses=PendingSchoolSerializer(many=True),
    )
    def get(self, request):
        return Response(PendingSchoolSerializer(services.pending_schools(), many=True).data)


class AdminApproveSchoolView(APIView):
    permission_classes = [IsStaffEditor]

    @extend_schema(
        operation_id="admin_schools_approve",
        tags=TAGS,
        request=PendingDecisionSerializer,
        responses=AdminSchoolSerializer,
    )
    def post(self, request):
        body = PendingDecisionSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        school, _ = services.save_school(**body.validated_data)
        _record(request, "create", school)
        return Response(AdminSchoolSerializer(_get(school.pk)).data)


class AdminRejectSchoolView(APIView):
    permission_classes = [IsStaffEditor]

    @extend_schema(
        operation_id="admin_schools_reject",
        tags=TAGS,
        request=PendingDecisionSerializer,
        responses=AffectedSerializer,
    )
    def post(self, request):
        body = PendingDecisionSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        district, number = body.validated_data["district"], body.validated_data["number"]
        users = services.reject_pending(district, number)
        label = f"{district.pk}/{number}"
        audit.record(request.user, "delete", "pending_school", label=label, request=request)
        return Response({"users": users})
