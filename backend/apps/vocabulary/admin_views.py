from django.db import transaction
from django.db.models import Count, Q
from django.http import HttpResponse
from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema, extend_schema_view
from rest_framework.exceptions import PermissionDenied
from rest_framework.parsers import MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts import audit
from apps.accounts.models import Role
from apps.content.admin_views import AdminViewSet, IsEditor

from . import importing, words
from .models import VocabularyWord
from .serializers import (
    BulkActionSerializer,
    BulkResultSerializer,
    ExportQuerySerializer,
    ImportRequestSerializer,
    ImportResultSerializer,
    LevelCountSerializer,
    WordAdminSerializer,
    WordFilterSerializer,
)

TAG = ["admin"]
TARGET = "vocabulary_word"
XLSX_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
CSV_TYPE = "text/csv; charset=utf-8"


def filtered(queryset, params: dict):
    if language := params.get("language"):
        queryset = queryset.filter(language=language)
    if level := params.get("level"):
        queryset = queryset.filter(level=level)
    if params.get("active") is not None:
        queryset = queryset.filter(is_active=params["active"])
    if q := (params.get("q") or "").strip():
        queryset = queryset.filter(
            Q(word_key__contains=words.normalize(q)) | Q(translation__icontains=q)
        )
    return queryset


def _file(content: bytes, content_type: str, name: str) -> HttpResponse:
    response = HttpResponse(content, content_type=content_type)
    response["Content-Disposition"] = f'attachment; filename="{name}"'
    response["Cache-Control"] = "private, no-store"
    return response


@extend_schema_view(
    list=extend_schema(
        operation_id="admin_vocabulary_list", tags=TAG, parameters=[WordFilterSerializer]
    ),
    create=extend_schema(operation_id="admin_vocabulary_create", tags=TAG),
    retrieve=extend_schema(operation_id="admin_vocabulary_retrieve", tags=TAG),
    partial_update=extend_schema(operation_id="admin_vocabulary_update", tags=TAG),
    destroy=extend_schema(operation_id="admin_vocabulary_delete", tags=TAG),
)
class WordAdminViewSet(AdminViewSet):
    target_type = TARGET
    snapshot_fields = ("language", "word", "translation", "level", "is_active", "image")
    serializer_class = WordAdminSerializer
    queryset = VocabularyWord.objects.all()
    filter_backends = []
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]

    def label(self, instance) -> str:
        return instance.word

    def get_queryset(self):
        queryset = VocabularyWord.objects.order_by("language", "word_key")
        if self.action != "list":
            return queryset
        query = WordFilterSerializer(data=self.request.query_params)
        query.is_valid(raise_exception=True)
        return filtered(queryset, query.validated_data)


class BulkView(APIView):
    permission_classes = [IsEditor]

    @extend_schema(
        operation_id="admin_vocabulary_bulk",
        tags=TAG,
        request=BulkActionSerializer,
        responses=BulkResultSerializer,
        summary="Ommaviy amal; o'chirish — faqat admin",
    )
    def post(self, request):
        body = BulkActionSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        action = body.validated_data["action"]
        level = body.validated_data.get("level")
        if action == "delete" and request.user.role != Role.ADMIN:
            raise PermissionDenied
        with transaction.atomic():
            rows = VocabularyWord.objects.filter(pk__in=body.validated_data["ids"])
            names = list(rows.values_list("word", flat=True)[:20])
            if action == "delete":
                affected, _ = rows.delete()
            else:
                changes = {
                    "set_level": {"level": level},
                    "activate": {"is_active": True},
                    "deactivate": {"is_active": False},
                }[action]
                affected = rows.update(**changes, updated_at=timezone.now())
            audit.record(
                request.user,
                "delete" if action == "delete" else "update",
                TARGET,
                label=", ".join(names),
                after={"bulk": action, "count": affected, "level": level},
                request=request,
            )
        return Response({"affected": affected})


class ImportView(APIView):
    permission_classes = [IsEditor]
    parser_classes = [MultiPartParser]

    @extend_schema(
        operation_id="admin_vocabulary_import",
        tags=TAG,
        request={"multipart/form-data": ImportRequestSerializer},
        responses=ImportResultSerializer,
        summary="CSV/Excel import; `dry_run` (default) — faqat hisobot",
    )
    def post(self, request):
        body = ImportRequestSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        data = body.validated_data
        with transaction.atomic():
            result = importing.run_import(
                data["file"], data["language"], data["on_duplicate"], data["dry_run"]
            )
            if not data["dry_run"]:
                audit.record(
                    request.user,
                    "create",
                    TARGET,
                    label=data["file"].name,
                    after={
                        "language": data["language"],
                        "created": result["created"],
                        "updated": result["updated"],
                    },
                    request=request,
                )
        return Response(result)


class ExportView(APIView):
    permission_classes = [IsEditor]

    @extend_schema(
        operation_id="admin_vocabulary_export",
        tags=TAG,
        parameters=[ExportQuerySerializer],
        responses={(200, "text/csv"): OpenApiTypes.BINARY, (200, XLSX_TYPE): OpenApiTypes.BINARY},
        summary="Filtrlangan so'zlar CSV yoki Excel faylida",
    )
    def get(self, request):
        query = ExportQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        header = (*importing.COLUMNS, "language")
        rows = filtered(
            VocabularyWord.objects.order_by("language", "level", "word_key"), query.validated_data
        ).values_list(*header)
        if query.validated_data["kind"] == "xlsx":
            return _file(importing.to_xlsx(header, rows.iterator()), XLSX_TYPE, "sozlar.xlsx")
        return _file(importing.to_csv(header, rows.iterator()), CSV_TYPE, "sozlar.csv")


class SampleView(APIView):
    permission_classes = [IsEditor]

    @extend_schema(
        operation_id="admin_vocabulary_sample",
        tags=TAG,
        responses={(200, "text/csv"): OpenApiTypes.BINARY},
        summary="Namuna CSV",
    )
    def get(self, request):
        content = importing.to_csv(importing.COLUMNS, importing.SAMPLE_ROWS)
        return _file(content, CSV_TYPE, "namuna.csv")


class StatsView(APIView):
    permission_classes = [IsEditor]

    @extend_schema(
        operation_id="admin_vocabulary_stats",
        tags=TAG,
        responses=LevelCountSerializer(many=True),
        summary="So'zlar soni: til va daraja bo'yicha (jami va faol)",
    )
    def get(self, request):
        rows = (
            VocabularyWord.objects.values("language", "level")
            .annotate(total=Count("pk"), active=Count("pk", filter=Q(is_active=True)))
            .order_by("language", "level")
        )
        return Response(list(rows))
