from django.conf import settings
from django.shortcuts import get_object_or_404
from drf_spectacular.utils import extend_schema
from rest_framework.generics import ListCreateAPIView, RetrieveUpdateDestroyAPIView
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.content.pdf_serializers import (
    PdfUploadCompleteSerializer,
    PdfUploadFileSerializer,
    PdfUploadInitSerializer,
    PdfUploadPlanSerializer,
)
from apps.core.permissions import IsRole
from apps.core.throttling import PdfUploadThrottle

from . import services
from .serializers import TeacherPresentationSerializer

TAGS = ["teacher-presentations"]
IsTeacher = IsRole("teacher")


def _get(request, pk):
    return get_object_or_404(services.own(request.user), pk=pk)


def _data(request, item):
    return TeacherPresentationSerializer(item, context={"request": request}).data


class TeacherPresentationListCreateView(ListCreateAPIView):
    permission_classes = [IsTeacher]
    serializer_class = TeacherPresentationSerializer
    pagination_class = None
    filter_backends: list = []

    def get_queryset(self):
        return services.own(self.request.user)

    def perform_create(self, serializer):
        serializer.save(teacher=self.request.user)

    @extend_schema(operation_id="teacher_presentations_list", tags=TAGS)
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)

    @extend_schema(
        operation_id="teacher_presentations_create",
        tags=TAGS,
        summary="Taqdimot yozuvini yaratish (PDF keyin `upload/` bilan yuklanadi)",
    )
    def post(self, request, *args, **kwargs):
        return super().post(request, *args, **kwargs)


@extend_schema(tags=TAGS)
class TeacherPresentationDetailView(RetrieveUpdateDestroyAPIView):
    permission_classes = [IsTeacher]
    serializer_class = TeacherPresentationSerializer
    http_method_names = ["get", "patch", "delete", "head", "options"]

    def get_queryset(self):
        return services.own(self.request.user)

    def perform_destroy(self, instance):
        services.delete_item(instance)

    @extend_schema(operation_id="teacher_presentations_retrieve")
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)

    @extend_schema(operation_id="teacher_presentations_update")
    def patch(self, request, *args, **kwargs):
        return super().patch(request, *args, **kwargs)

    @extend_schema(operation_id="teacher_presentations_destroy")
    def delete(self, request, *args, **kwargs):
        return super().delete(request, *args, **kwargs)


class UploadInitView(APIView):
    permission_classes = [IsTeacher]
    parser_classes = [JSONParser, FormParser]
    throttle_classes = [PdfUploadThrottle]

    @extend_schema(
        operation_id="teacher_presentations_upload_init",
        tags=TAGS,
        request=PdfUploadInitSerializer,
        responses=PdfUploadPlanSerializer,
        summary="PDF yuklashni boshlash: `direct` — R2/S3 multipart, `proxy` — lokal (dev)",
    )
    def post(self, request, pk):
        body = PdfUploadInitSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        data = body.validated_data
        plan = services.begin_upload(
            _get(request, pk), data["filename"], data["size"], data["content_type"]
        )
        return Response(
            {
                "mode": plan.mode,
                "part_size": plan.part_size,
                "part_urls": list(plan.part_urls),
                "expires_in": settings.PDF_SIGNED_URL_SECONDS,
            }
        )


class UploadCompleteView(APIView):
    permission_classes = [IsTeacher]
    throttle_classes = [PdfUploadThrottle]

    @extend_schema(
        operation_id="teacher_presentations_upload_complete",
        tags=TAGS,
        request=PdfUploadCompleteSerializer,
        responses=TeacherPresentationSerializer,
    )
    def post(self, request, pk):
        body = PdfUploadCompleteSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        item = services.complete_upload(_get(request, pk), body.validated_data["parts"])
        return Response(_data(request, item))


class UploadAbortView(APIView):
    permission_classes = [IsTeacher]

    @extend_schema(
        operation_id="teacher_presentations_upload_abort",
        tags=TAGS,
        request=None,
        responses={204: None},
    )
    def post(self, request, pk):
        services.abort_upload(_get(request, pk))
        return Response(status=204)


class UploadFileView(APIView):
    permission_classes = [IsTeacher]
    parser_classes = [MultiPartParser]
    throttle_classes = [PdfUploadThrottle]

    @extend_schema(
        operation_id="teacher_presentations_upload",
        tags=TAGS,
        request={"multipart/form-data": PdfUploadFileSerializer},
        responses=TeacherPresentationSerializer,
        summary="Lokal (dev) rejim: PDF'ni backend orqali yuklash (R2/S3 da 409)",
    )
    def post(self, request, pk):
        body = PdfUploadFileSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        item = services.upload_file(_get(request, pk), body.validated_data["file"])
        return Response(_data(request, item))
