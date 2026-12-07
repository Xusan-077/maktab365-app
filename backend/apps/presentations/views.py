"""Ochiq va o'quvchi endpoint'lari: yagona taqdimotlar katalogi (barcha manbalar), taqdimot
sahifasi, mavzu pleeri va shaxsiy jarayon."""

from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework.exceptions import NotFound
from rest_framework.generics import ListAPIView
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.analytics.services import bump, local_today
from apps.content.cache import is_staff
from apps.content.views import GRADE_PARAM, SUBJECT_PARAM, _int_param
from apps.core.pagination import DefaultPagination
from apps.core.permissions import IsLearner
from apps.core.throttling import StatsThrottle

from . import services
from .models import Presentation, PresentationDailyStat, PresentationProgress, Status
from .serializers import (
    PresentationCardSerializer,
    PresentationFacetsSerializer,
    PresentationProgressSerializer,
    PresentationProgressWriteSerializer,
    PresentationSerializer,
    PresentationStatEventSerializer,
)

TAGS = ["presentations"]


CATALOG_PARAMS = [
    OpenApiParameter("q", OpenApiTypes.STR, description="Mavzu, darslik yoki fan nomi"),
    GRADE_PARAM,
    SUBJECT_PARAM,
]
CATALOG_CACHE = "public, max-age=60"


def _catalog_filters(request) -> dict:
    params = request.query_params
    return {
        "query": params.get("q", "")[:100],
        "grade": _int_param(request, "grade"),
        "subject": params.get("subject", "")[:80],
    }


class PresentationCatalogView(ListAPIView):
    """Ochiq katalog (`/taqdimotlar`): nashr qilingan kitoblardagi nashr qilingan taqdimotlar."""

    permission_classes = [AllowAny]
    serializer_class = PresentationCardSerializer
    pagination_class = DefaultPagination
    filter_backends: list = []

    @extend_schema(
        operation_id="presentations_list",
        tags=TAGS,
        parameters=CATALOG_PARAMS,
        summary="Barcha taqdimotlar katalogi (darslik mavzulari va erkin mavzular, har qanday "
        "manba): sinf → fan → darslik → mundarija tartibida",
    )
    def get(self, request, *args, **kwargs):
        response = super().get(request, *args, **kwargs)
        response["Cache-Control"] = CATALOG_CACHE
        return response

    def get_queryset(self):
        return services.search_presentations(**_catalog_filters(self.request))

    def paginate_queryset(self, queryset):
        page = super().paginate_queryset(queryset)
        self._titles = services.subject_titles(row.subject_slug for row in page or [])
        return page

    def get_serializer_context(self):
        context = super().get_serializer_context()
        context["subject_titles"] = getattr(self, "_titles", {})
        return context


class PresentationFacetsView(APIView):
    permission_classes = [AllowAny]

    @extend_schema(
        operation_id="presentations_facets",
        tags=TAGS,
        parameters=CATALOG_PARAMS,
        responses=PresentationFacetsSerializer,
        summary="Katalog filtrlari: taqdimoti bor sinflar va fanlar (soni bilan)",
    )
    def get(self, request):
        data = services.presentation_facets(**_catalog_filters(request))
        response = Response(PresentationFacetsSerializer(data).data)
        response["Cache-Control"] = CATALOG_CACHE
        return response


class PresentationDetailView(APIView):
    permission_classes = [AllowAny]

    @extend_schema(
        operation_id="presentations_retrieve",
        tags=TAGS,
        responses=PresentationSerializer,
        summary="Taqdimot sahifasi (katalogdagi har qanday taqdimot). Ochiq bo'lmagan — 404",
    )
    def get(self, request, pk):
        presentation = services.public_presentations().filter(pk=pk).first()
        if presentation is None:
            raise NotFound()
        response = Response(PresentationSerializer(presentation).data)
        response["Cache-Control"] = CATALOG_CACHE
        return response


class TopicPresentationView(APIView):
    permission_classes = [AllowAny]

    @extend_schema(
        operation_id="topic_presentation_retrieve",
        tags=TAGS,
        responses=PresentationSerializer,
        summary="Mavzu (bo'lim) prezentatsiyasi: nashr qilingani; staff — qoralama ham",
    )
    def get(self, request, chapter_id):
        presentation = services.visible_presentation(request, chapter_id)
        response = Response(PresentationSerializer(presentation).data)
        if is_staff(request.user) or presentation.status != Status.PUBLISHED:
            response["Cache-Control"] = "private, no-store"
        else:
            response["Cache-Control"] = "public, max-age=60"
        return response


def _learner_presentation(request, presentation_id) -> Presentation:
    """Jarayon faqat o'quvchiga ko'rinadigan prezentatsiyaga yoziladi (bir xil qoida)."""
    presentation = Presentation.objects.filter(pk=presentation_id).only("chapter_id").first()
    if presentation is None:
        raise NotFound()
    return services.visible_presentation(request, presentation.chapter_id)


class PresentationProgressView(APIView):
    permission_classes = [IsLearner]

    @extend_schema(
        operation_id="me_presentation_progress_retrieve",
        tags=TAGS,
        responses=PresentationProgressSerializer,
        summary="Prezentatsiya bo'yicha shaxsiy jarayon; yozuv bo'lmasa 404",
    )
    def get(self, request, presentation_id):
        presentation = _learner_presentation(request, presentation_id)
        row = PresentationProgress.objects.filter(
            user=request.user, presentation=presentation
        ).first()
        if row is None:
            raise NotFound()
        return Response(PresentationProgressSerializer(row).data)

    @extend_schema(
        operation_id="me_presentation_progress_update",
        tags=TAGS,
        request=PresentationProgressWriteSerializer,
        responses=PresentationProgressSerializer,
        summary="Jarayonni yozish (idempotent; qat'iy yangiroq mijoz vaqti yutadi)",
    )
    def put(self, request, presentation_id):
        body = PresentationProgressWriteSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        presentation = _learner_presentation(request, presentation_id)
        data = body.validated_data
        row = services.apply_progress(request.user, presentation, data, data.get("updated_at"))
        return Response(PresentationProgressSerializer(row).data)


class PresentationStatEventView(APIView):
    """Anonim sanagich: taqdimot ochildi (kitoblar `pdf-books/{id}/stats/` kabi). Faqat son,
    kirish talab qilinmaydi; yashirin/noma'lum taqdimot jim e'tiborsiz (mavjudlik oshkor
    bo'lmasin)."""

    permission_classes = [AllowAny]
    authentication_classes: list = []
    throttle_classes = [StatsThrottle]

    @extend_schema(
        operation_id="presentations_stat_event",
        request=PresentationStatEventSerializer,
        responses={204: None},
        summary="Anonim statistika: taqdimot ochildi",
        tags=TAGS,
    )
    def post(self, request, pk):
        body = PresentationStatEventSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        if services.public_presentations().filter(pk=pk).exists():
            bump(PresentationDailyStat, {"presentation_id": pk, "day": local_today()}, "opens")
        return Response(status=204)
