"""Ochiq va o'quvchi endpoint'lari: mavzu prezentatsiyasi va shaxsiy jarayon."""

from drf_spectacular.utils import extend_schema
from rest_framework.exceptions import NotFound
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.content.cache import is_staff
from apps.core.permissions import IsLearner

from . import services
from .models import Presentation, PresentationProgress, Status
from .serializers import (
    PresentationProgressSerializer,
    PresentationProgressWriteSerializer,
    PresentationSerializer,
)

TAGS = ["presentations"]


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
