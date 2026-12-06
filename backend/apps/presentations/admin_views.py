"""Admin (editor+admin): prezentatsiyalar CRUD, nashr, JSON import/eksport, namunalar.

O'chirish va nashrdan qaytarish — faqat admin (kitoblar kabi). Audit `presentation`."""

from django.conf import settings
from django.db import transaction
from django.db.models import Q
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts import audit
from apps.content.admin_views import IsAdmin, IsEditor
from apps.content.pdf_serializers import (
    PdfUploadCompleteSerializer,
    PdfUploadFileSerializer,
    PdfUploadInitSerializer,
    PdfUploadPlanSerializer,
)
from apps.core.pagination import DefaultPagination
from apps.core.throttling import PdfUploadThrottle

from . import services
from .models import Presentation, Source, Status
from .rules import validate_slides
from .serializers import (
    CoverUploadSerializer,
    DeckExportSerializer,
    DeckImportPreviewSerializer,
    DeckImportRequestSerializer,
    HtmlUploadSerializer,
    PresentationAdminSerializer,
    PresentationCreateSerializer,
    PresentationListQuerySerializer,
    PresentationUpdateSerializer,
)
from .services import SAMPLE_SUBJECTS

TAG = ["admin"]
TARGET = "presentation"
SNAPSHOT_FIELDS = ("title", "subject", "theme_override", "status", "source")


def _get(pk) -> Presentation:
    presentation = (
        Presentation.objects.select_related("chapter__book__subject")
        .filter(pk=pk, chapter__isnull=False)  # yangi (`json`/`pdf`) taqdimotlar `deck_views` da
        .first()
    )
    if presentation is None:
        raise NotFound()
    return presentation


def _record(request, action: str, presentation: Presentation, before=None) -> None:
    audit.record(
        request.user,
        action,
        TARGET,
        presentation.pk,
        label=presentation.title[:60],
        before=before,
        after=audit.snapshot(presentation, SNAPSHOT_FIELDS),
        request=request,
    )


class PresentationAdminListView(APIView):
    permission_classes = [IsEditor]
    # drf-spectacular shu orqali javobni `PaginatedPresentationAdminList` deb e'lon qiladi.
    pagination_class = DefaultPagination

    @extend_schema(
        operation_id="admin_presentations_list",
        tags=TAG,
        parameters=[PresentationListQuerySerializer],
        responses=PresentationAdminSerializer(many=True),
        summary="Prezentatsiyalar (`?status=&subject=&grade=&book_subject=&book=&q=`), "
        "oxirgi o'zgargan birinchi",
    )
    def get(self, request):
        query = PresentationListQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        params = query.validated_data
        queryset = (
            Presentation.objects.select_related("chapter__book__subject")
            .filter(chapter__isnull=False)
            .order_by("-updated_at")
        )
        if params.get("status"):
            queryset = queryset.filter(status=params["status"])
        if params.get("subject"):
            queryset = queryset.filter(subject=params["subject"])
        if params.get("grade"):
            queryset = queryset.filter(chapter__book__grade=params["grade"])
        if params.get("book_subject"):
            queryset = queryset.filter(chapter__book__subject__slug=params["book_subject"])
        if params.get("book"):
            queryset = queryset.filter(chapter__book_id=params["book"])
        if params.get("q"):
            queryset = queryset.filter(
                Q(title__icontains=params["q"]) | Q(chapter__title__icontains=params["q"])
            )
        paginator = self.pagination_class()
        page = paginator.paginate_queryset(queryset, request, view=self)
        return paginator.get_paginated_response(PresentationAdminSerializer(page, many=True).data)

    @extend_schema(
        operation_id="admin_presentations_create",
        tags=TAG,
        request=PresentationCreateSerializer,
        responses={201: PresentationAdminSerializer},
        summary="Yaratish (qoralama). Bir bo'limga bitta — aks holda 409 `presentation_exists`",
    )
    def post(self, request):
        body = PresentationCreateSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        with transaction.atomic():
            presentation = services.create_presentation(request.user, body.validated_data)
            _record(request, "create", presentation)
        return Response(PresentationAdminSerializer(_get(presentation.pk)).data, status=201)


class PresentationAdminDetailView(APIView):
    def get_permissions(self):
        return [IsAdmin() if self.request.method == "DELETE" else IsEditor()]

    @extend_schema(
        operation_id="admin_presentations_retrieve", tags=TAG, responses=PresentationAdminSerializer
    )
    def get(self, request, pk):
        presentation = _get(pk)
        return Response(PresentationAdminSerializer(presentation).data)

    @extend_schema(
        operation_id="admin_presentations_update",
        tags=TAG,
        request=PresentationUpdateSerializer,
        responses=PresentationAdminSerializer,
        summary="Tahrirlash; nashr qilinganda slaydlar nashr qoidalaridan o'tishi shart",
    )
    def patch(self, request, pk):
        body = PresentationUpdateSerializer(data=request.data, partial=True)
        body.is_valid(raise_exception=True)
        data = body.validated_data
        with transaction.atomic():
            presentation = _get(pk)
            before = audit.snapshot(presentation, SNAPSHOT_FIELDS)
            # HTML/PDF manbada slaydlar fayl ichida: `slides` e'tiborsiz.
            if "slides" in data and presentation.source == Source.TEMPLATE:
                published = presentation.status == Status.PUBLISHED
                slides, errors = validate_slides(data["slides"], publish=published)
                if errors:
                    raise ValidationError(errors)
                presentation.slides = slides
            for field in ("title", "subject", "theme_override"):
                if field in data:
                    setattr(presentation, field, data[field])
            presentation.save()
            _record(request, "update", presentation, before)
        return Response(PresentationAdminSerializer(presentation).data)

    @extend_schema(operation_id="admin_presentations_destroy", tags=TAG, responses={204: None})
    def delete(self, request, pk):
        with transaction.atomic():
            presentation = _get(pk)
            _record(request, "delete", presentation)
            services.delete_presentation(presentation)
        return Response(status=204)


class PresentationHtmlUploadView(APIView):
    permission_classes = [IsEditor]
    parser_classes = [MultiPartParser]

    @extend_schema(
        operation_id="admin_presentations_html_upload",
        tags=TAG,
        request={"multipart/form-data": HtmlUploadSerializer},
        responses=PresentationAdminSerializer,
        summary="HTML manba: taqdimot fayli va ixtiyoriy muqova (eskisi almashtiriladi). "
        "Xatolar: 409 `not_html_source`, 413 `file_too_large`, 415 `unsupported_type`, "
        "400 `file.no_slides`",
    )
    def post(self, request, pk):
        body = HtmlUploadSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        with transaction.atomic():
            presentation = _get(pk)
            before = audit.snapshot(presentation, SNAPSHOT_FIELDS)
            services.upload_html(
                presentation, body.validated_data["file"], body.validated_data.get("cover")
            )
            _record(request, "html_upload", presentation, before)
        return Response(PresentationAdminSerializer(presentation).data)


class PresentationPdfUploadInitView(APIView):
    permission_classes = [IsEditor]
    parser_classes = [JSONParser, FormParser]
    throttle_classes = [PdfUploadThrottle]

    @extend_schema(
        operation_id="admin_presentations_pdf_upload_init",
        tags=TAG,
        request=PdfUploadInitSerializer,
        responses=PdfUploadPlanSerializer,
        summary="PDF yuklashni boshlash (darsliklar kabi): `direct` — R2/S3 multipart imzolangan "
        "URL'lari, `proxy` — lokal (dev). Xatolar: 409 `not_pdf_source`, 413 `file_too_large`, "
        "415 `unsupported_type`",
    )
    def post(self, request, pk):
        body = PdfUploadInitSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        data = body.validated_data
        plan = services.begin_pdf_upload(
            _get(pk), data["filename"], data["size"], data["content_type"]
        )
        return Response(
            {
                "mode": plan.mode,
                "part_size": plan.part_size,
                "part_urls": list(plan.part_urls),
                "expires_in": settings.PDF_SIGNED_URL_SECONDS,
            }
        )


class PresentationPdfUploadCompleteView(APIView):
    permission_classes = [IsEditor]
    throttle_classes = [PdfUploadThrottle]

    @extend_schema(
        operation_id="admin_presentations_pdf_upload_complete",
        tags=TAG,
        request=PdfUploadCompleteSerializer,
        responses=PresentationAdminSerializer,
        summary="R2/S3 multipart'ni yakunlash: fayl o'qilib `%PDF-` imzosi va sahifalar soni "
        "tekshiriladi, eski fayl almashtiriladi. Xatolar: 409 `no_pending_upload`, "
        "400 `file.invalid_pdf` / `file.pdf_encrypted`, 413, 415",
    )
    def post(self, request, pk):
        body = PdfUploadCompleteSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        presentation = _get(pk)
        before = audit.snapshot(presentation, SNAPSHOT_FIELDS)
        services.complete_pdf_upload(presentation, body.validated_data["parts"])
        _record(request, "pdf_upload", presentation, before)
        return Response(PresentationAdminSerializer(presentation).data)


class PresentationPdfUploadAbortView(APIView):
    permission_classes = [IsEditor]

    @extend_schema(
        operation_id="admin_presentations_pdf_upload_abort",
        tags=TAG,
        request=None,
        responses={204: None},
        summary="Tugallanmagan PDF yuklashni bekor qilish (joriy faylga tegmaydi)",
    )
    def post(self, request, pk):
        services.abort_pdf_upload(_get(pk))
        return Response(status=204)


class PresentationPdfUploadView(APIView):
    permission_classes = [IsEditor]
    parser_classes = [MultiPartParser]
    throttle_classes = [PdfUploadThrottle]

    @extend_schema(
        operation_id="admin_presentations_pdf_upload",
        tags=TAG,
        request={"multipart/form-data": PdfUploadFileSerializer},
        responses=PresentationAdminSerializer,
        summary="Lokal (dev) rejim: PDF'ni backend orqali yuklash (R2/S3 da 409 "
        "`direct_upload_required`)",
    )
    def post(self, request, pk):
        body = PdfUploadFileSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        presentation = _get(pk)
        before = audit.snapshot(presentation, SNAPSHOT_FIELDS)
        services.upload_pdf(presentation, body.validated_data["file"])
        _record(request, "pdf_upload", presentation, before)
        return Response(PresentationAdminSerializer(presentation).data)


class PresentationPageCoverView(APIView):
    permission_classes = [IsEditor]
    parser_classes = [MultiPartParser]

    @extend_schema(
        operation_id="admin_presentations_page_cover_upload",
        tags=TAG,
        request={"multipart/form-data": CoverUploadSerializer},
        responses=PresentationAdminSerializer,
        summary="PDF 1-sahifasidan avtomatik muqova (admin brauzeri pdf.js bilan chizib yuboradi). "
        "Admin yuklagan muqova (`cover/`) ustun. Xatolar: 409 `not_pdf_source`, `pdf_missing`, "
        "413 `file_too_large`, 415 `unsupported_type`",
    )
    def post(self, request, pk):
        body = CoverUploadSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        with transaction.atomic():
            presentation = _get(pk)
            services.set_page_cover(presentation, body.validated_data["cover"])
        return Response(PresentationAdminSerializer(presentation).data)


class PresentationCoverView(APIView):
    permission_classes = [IsEditor]
    parser_classes = [MultiPartParser]

    @extend_schema(
        operation_id="admin_presentations_cover_upload",
        tags=TAG,
        request={"multipart/form-data": CoverUploadSerializer},
        responses=PresentationAdminSerializer,
        summary="Muqova (screen) yuklash: katalog kartasida PDF 1-sahifasi o'rniga. "
        "Xatolar: 413 `file_too_large`, 415 `unsupported_type`",
    )
    def post(self, request, pk):
        body = CoverUploadSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        with transaction.atomic():
            presentation = _get(pk)
            services.set_cover(presentation, body.validated_data["cover"])
            _record(request, "cover_upload", presentation)
        return Response(PresentationAdminSerializer(presentation).data)

    @extend_schema(
        operation_id="admin_presentations_cover_remove",
        tags=TAG,
        request=None,
        responses={200: PresentationAdminSerializer},
        summary="Admin muqovasini olib tashlash (PDF'da 1-sahifa muqovasi qaytadi)",
    )
    def delete(self, request, pk):
        with transaction.atomic():
            presentation = _get(pk)
            services.remove_cover(presentation)
            _record(request, "cover_remove", presentation)
        return Response(PresentationAdminSerializer(presentation).data)


class PresentationPublishView(APIView):
    permission_classes = [IsEditor]

    @extend_schema(
        operation_id="admin_presentations_publish",
        tags=TAG,
        request=None,
        responses=PresentationAdminSerializer,
        summary="Nashr: to'plam qoidalari (12–14 slayd, sarlavha/xayrlashuv, interaktiv, test)",
    )
    def post(self, request, pk):
        with transaction.atomic():
            presentation = _get(pk)
            services.publish(presentation)
            _record(request, "publish", presentation)
        return Response(PresentationAdminSerializer(presentation).data)


class PresentationUnpublishView(APIView):
    permission_classes = [IsAdmin]

    @extend_schema(
        operation_id="admin_presentations_unpublish",
        tags=TAG,
        request=None,
        responses=PresentationAdminSerializer,
    )
    def post(self, request, pk):
        with transaction.atomic():
            presentation = _get(pk)
            services.unpublish(presentation)
            _record(request, "unpublish", presentation)
        return Response(PresentationAdminSerializer(presentation).data)


class PresentationImportView(APIView):
    permission_classes = [IsEditor]

    @extend_schema(
        operation_id="admin_presentations_import_preview",
        tags=TAG,
        request=DeckImportRequestSerializer,
        responses=DeckImportPreviewSerializer,
        summary="JSON importni tekshirish va ko'rinishi (hech narsa saqlanmaydi)",
    )
    def post(self, request):
        body = DeckImportRequestSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        return Response(services.preview_import(body.validated_data["deck"]))


class PresentationExportView(APIView):
    permission_classes = [IsEditor]

    @extend_schema(
        operation_id="admin_presentations_export", tags=TAG, responses=DeckExportSerializer
    )
    def get(self, request, pk):
        return Response(services.export_deck(_get(pk)))


class PresentationSampleView(APIView):
    permission_classes = [IsEditor]

    @extend_schema(
        operation_id="admin_presentations_sample",
        tags=TAG,
        parameters=[
            OpenApiParameter(
                "subject", OpenApiTypes.STR, OpenApiParameter.PATH, enum=list(SAMPLE_SUBJECTS)
            )
        ],
        responses=DeckExportSerializer,
        summary="Namuna JSON (fan bo'yicha 13 slaydli to'plam)",
    )
    def get(self, request, subject):
        return Response(services.load_sample(subject))
