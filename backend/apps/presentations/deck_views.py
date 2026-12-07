"""Shablonli (JSON) va PDF taqdimotlar API'si: ochiq katalog/sahifa va admin CRUD.

Mavjud PDF yuklash servislari (`services`) qayta ishlatiladi. Audit `presentation`."""

from django.conf import settings
from django.db import transaction
from django.db.models import Count, Q
from django.http import HttpResponse
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework.exceptions import APIException, NotFound
from rest_framework.generics import ListAPIView
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny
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
from apps.content.views import GRADE_PARAM, SUBJECT_PARAM, _int_param
from apps.core.pagination import DefaultPagination
from apps.core.throttling import PdfUploadThrottle

from . import deck_services, pptx_services, services
from .deck_rules import validate_deck
from .deck_serializers import (
    DeckAdminSerializer,
    DeckCardSerializer,
    DeckCreateSerializer,
    DeckFacetsSerializer,
    DeckListQuerySerializer,
    DeckSerializer,
    DeckUpdateSerializer,
    DeckValidateRequestSerializer,
    DeckValidateResponseSerializer,
    PptxTemplateSerializer,
    PptxTemplateUploadSerializer,
)
from .models import PptxTemplate, Presentation, Source
from .pptx_rules import PPTX_MIME
from .pptx_sample import build_template
from .serializers import CoverUploadSerializer

PUBLIC_TAG = ["decks"]
ADMIN_TAG = ["admin"]
TARGET = "presentation"
SNAPSHOT_FIELDS = (
    "topic",
    "subject_slug",
    "grade",
    "status",
    "source",
    "pptx_template_id",
)
CATALOG_CACHE = "public, max-age=60"
CATALOG_PARAMS = [
    OpenApiParameter("q", OpenApiTypes.STR, description="Mavzu yoki fan"),
    GRADE_PARAM,
    SUBJECT_PARAM,
]


# --- Ochiq ---


def _catalog_filters(request) -> dict:
    params = request.query_params
    return {
        "query": params.get("q", "")[:100],
        "grade": _int_param(request, "grade"),
        "subject": params.get("subject", "")[:80],
    }


class DeckCatalogView(ListAPIView):
    permission_classes = [AllowAny]
    serializer_class = DeckCardSerializer
    pagination_class = DefaultPagination
    filter_backends: list = []

    @extend_schema(
        operation_id="decks_list",
        tags=PUBLIC_TAG,
        parameters=CATALOG_PARAMS,
        summary="Taqdimotlar katalogi (`?q=&grade=&subject=`): sinf → fan → mavzu tartibida",
    )
    def get(self, request, *args, **kwargs):
        response = super().get(request, *args, **kwargs)
        response["Cache-Control"] = CATALOG_CACHE
        return response

    def get_queryset(self):
        return deck_services.search_decks(**_catalog_filters(self.request))

    def get_serializer_context(self):
        context = super().get_serializer_context()
        context["subject_titles"] = deck_services.subject_titles(
            self.get_queryset().values_list("subject_slug", flat=True).distinct()
        )
        return context


class DeckFacetsView(APIView):
    permission_classes = [AllowAny]

    @extend_schema(
        operation_id="decks_facets",
        tags=PUBLIC_TAG,
        parameters=CATALOG_PARAMS,
        responses=DeckFacetsSerializer,
        summary="Katalog filtrlari: taqdimoti bor sinflar va fanlar (soni bilan)",
    )
    def get(self, request):
        data = deck_services.deck_facets(**_catalog_filters(request))
        response = Response(DeckFacetsSerializer(data).data)
        response["Cache-Control"] = CATALOG_CACHE
        return response


class DeckDetailView(APIView):
    permission_classes = [AllowAny]

    @extend_schema(
        operation_id="decks_retrieve",
        tags=PUBLIC_TAG,
        responses=DeckSerializer,
        summary="Taqdimot sahifasi: JSON slaydlar yoki PDF manzili. Nashr qilinmagan — 404",
    )
    def get(self, request, pk):
        deck = deck_services.public_decks().filter(pk=pk).first()
        if deck is None:
            raise NotFound()
        titles = deck_services.subject_titles([deck.subject_slug])
        response = Response(DeckSerializer(deck, context={"subject_titles": titles}).data)
        response["Cache-Control"] = CATALOG_CACHE
        return response


# --- Admin ---


def _admin_decks():
    """Admin: shablon (JSON) va PDF taqdimotlar — darslik mavzusiga bog'langanlari ham."""
    return Presentation.objects.filter(source__in=[Source.JSON, Source.PDF]).select_related(
        "chapter__book"
    )


def _get(pk) -> Presentation:
    deck = _admin_decks().filter(pk=pk).first()
    if deck is None:
        raise NotFound()
    return deck


def _serialize(deck: Presentation) -> dict:
    titles = deck_services.subject_titles([deck.subject_slug])
    return DeckAdminSerializer(deck, context={"subject_titles": titles}).data


def _record(request, action: str, deck: Presentation, before=None) -> None:
    audit.record(
        request.user,
        action,
        TARGET,
        deck.pk,
        label=deck.topic[:60],
        before=before,
        after=audit.snapshot(deck, SNAPSHOT_FIELDS),
        request=request,
    )


class DeckAdminListView(APIView):
    permission_classes = [IsEditor]
    pagination_class = DefaultPagination

    @extend_schema(
        operation_id="admin_decks_list",
        tags=ADMIN_TAG,
        parameters=[DeckListQuerySerializer],
        responses=DeckAdminSerializer(many=True),
        summary="Taqdimotlar (`?q=&grade=&subject=&source=&book=`), oxirgi o'zgargan birinchi",
    )
    def get(self, request):
        query = DeckListQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        params = query.validated_data
        queryset = _admin_decks().order_by("-updated_at")
        if params.get("grade"):
            queryset = queryset.filter(grade=params["grade"])
        if params.get("subject"):
            queryset = queryset.filter(subject_slug=params["subject"])
        if params.get("source"):
            queryset = queryset.filter(source=params["source"])
        if params.get("book"):
            queryset = queryset.filter(chapter__book_id=params["book"])
        if params.get("q"):
            queryset = queryset.filter(
                Q(topic__icontains=params["q"]) | Q(subject_slug__icontains=params["q"])
            )
        paginator = self.pagination_class()
        page = paginator.paginate_queryset(queryset, request, view=self)
        titles = deck_services.subject_titles(row.subject_slug for row in page)
        data = DeckAdminSerializer(page, many=True, context={"subject_titles": titles}).data
        return paginator.get_paginated_response(data)

    @extend_schema(
        operation_id="admin_decks_create",
        tags=ADMIN_TAG,
        request=DeckCreateSerializer,
        responses={201: DeckAdminSerializer},
        summary="Yaratish. JSON: `deck` tekshiriladi (400, `details` — yo'l → kodlar) va darhol "
        "nashr qilinadi. PDF: fayl keyin yuklanadi (`pdf/upload-*`), yuklangach saytda ko'rinadi",
    )
    def post(self, request):
        body = DeckCreateSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        with transaction.atomic():
            deck = deck_services.create_deck(request.user, body.validated_data)
            _record(request, "create", deck)
        deck.refresh_from_db()  # PPTX shablonli: tranzaksiyadan keyin tayyorlangan
        return Response(_serialize(deck), status=201)


class DeckValidateView(APIView):
    permission_classes = [IsEditor]

    @extend_schema(
        operation_id="admin_decks_validate",
        tags=ADMIN_TAG,
        request=DeckValidateRequestSerializer,
        responses=DeckValidateResponseSerializer,
        summary="JSON'ni saqlamasdan tekshirish (HTML tozalanadi); xatolar 200 javobda",
    )
    def post(self, request):
        body = DeckValidateRequestSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        slides, errors = validate_deck(body.validated_data["deck"])
        return Response(
            {
                "valid": not errors,
                "slides": slides if not errors else [],
                "slide_count": len(slides),
                "errors": errors,
            }
        )


class DeckAdminDetailView(APIView):
    def get_permissions(self):
        return [IsAdmin() if self.request.method == "DELETE" else IsEditor()]

    @extend_schema(
        operation_id="admin_decks_retrieve", tags=ADMIN_TAG, responses=DeckAdminSerializer
    )
    def get(self, request, pk):
        return Response(_serialize(_get(pk)))

    @extend_schema(
        operation_id="admin_decks_update",
        tags=ADMIN_TAG,
        request=DeckUpdateSerializer,
        responses=DeckAdminSerializer,
        summary="Tahrirlash; `deck` (JSON almashtirish) qayta tekshiriladi",
    )
    def patch(self, request, pk):
        body = DeckUpdateSerializer(data=request.data, partial=True)
        body.is_valid(raise_exception=True)
        with transaction.atomic():
            deck = _get(pk)
            before = audit.snapshot(deck, SNAPSHOT_FIELDS)
            deck_services.update_deck(deck, body.validated_data)
            _record(request, "update", deck, before)
        deck.refresh_from_db()
        return Response(_serialize(deck))

    @extend_schema(operation_id="admin_decks_destroy", tags=ADMIN_TAG, responses={204: None})
    def delete(self, request, pk):
        with transaction.atomic():
            deck = _get(pk)
            _record(request, "delete", deck)
            services.delete_presentation(deck)
        return Response(status=204)


class DeckPublishView(APIView):
    permission_classes = [IsEditor]

    @extend_schema(
        operation_id="admin_decks_publish",
        tags=ADMIN_TAG,
        request=None,
        responses=DeckAdminSerializer,
        summary="Saytda ko'rsatish (PDF uchun fayl yuklangan bo'lishi shart: 400 `pdf_missing`)",
    )
    def post(self, request, pk):
        with transaction.atomic():
            deck = _get(pk)
            deck_services.set_published(deck, True)
            _record(request, "publish", deck)
        return Response(_serialize(deck))


class DeckUnpublishView(APIView):
    permission_classes = [IsAdmin]

    @extend_schema(
        operation_id="admin_decks_unpublish",
        tags=ADMIN_TAG,
        request=None,
        responses=DeckAdminSerializer,
        summary="Saytdan yashirish (faqat admin)",
    )
    def post(self, request, pk):
        with transaction.atomic():
            deck = _get(pk)
            deck_services.set_published(deck, False)
            _record(request, "unpublish", deck)
        return Response(_serialize(deck))


class DeckPdfUploadInitView(APIView):
    permission_classes = [IsEditor]
    parser_classes = [JSONParser, FormParser]
    throttle_classes = [PdfUploadThrottle]

    @extend_schema(
        operation_id="admin_decks_pdf_upload_init",
        tags=ADMIN_TAG,
        request=PdfUploadInitSerializer,
        responses=PdfUploadPlanSerializer,
        summary="PDF yuklashni boshlash (R2/S3 multipart yoki lokal `proxy`). Xatolar: 409 "
        "`not_pdf_source`, 413 `file_too_large`, 415 `unsupported_type`",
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


class DeckPdfUploadCompleteView(APIView):
    permission_classes = [IsEditor]
    throttle_classes = [PdfUploadThrottle]

    @extend_schema(
        operation_id="admin_decks_pdf_upload_complete",
        tags=ADMIN_TAG,
        request=PdfUploadCompleteSerializer,
        responses=DeckAdminSerializer,
        summary="Multipart'ni yakunlash: PDF tekshiriladi, eski fayl almashtiriladi",
    )
    def post(self, request, pk):
        body = PdfUploadCompleteSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        deck = _get(pk)
        before = audit.snapshot(deck, SNAPSHOT_FIELDS)
        services.complete_pdf_upload(deck, body.validated_data["parts"])
        _record(request, "pdf_upload", deck, before)
        return Response(_serialize(deck))


class DeckPdfUploadAbortView(APIView):
    permission_classes = [IsEditor]

    @extend_schema(
        operation_id="admin_decks_pdf_upload_abort",
        tags=ADMIN_TAG,
        request=None,
        responses={204: None},
        summary="Tugallanmagan PDF yuklashni bekor qilish",
    )
    def post(self, request, pk):
        services.abort_pdf_upload(_get(pk))
        return Response(status=204)


class DeckPdfUploadView(APIView):
    permission_classes = [IsEditor]
    parser_classes = [MultiPartParser]
    throttle_classes = [PdfUploadThrottle]

    @extend_schema(
        operation_id="admin_decks_pdf_upload",
        tags=ADMIN_TAG,
        request={"multipart/form-data": PdfUploadFileSerializer},
        responses=DeckAdminSerializer,
        summary="Lokal (dev): PDF'ni backend orqali yuklash (R2/S3 da 409 "
        "`direct_upload_required`)",
    )
    def post(self, request, pk):
        body = PdfUploadFileSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        deck = _get(pk)
        before = audit.snapshot(deck, SNAPSHOT_FIELDS)
        services.upload_pdf(deck, body.validated_data["file"])
        _record(request, "pdf_upload", deck, before)
        return Response(_serialize(deck))


class DeckPageCoverView(APIView):
    permission_classes = [IsEditor]
    parser_classes = [MultiPartParser]

    @extend_schema(
        operation_id="admin_decks_page_cover_upload",
        tags=ADMIN_TAG,
        request={"multipart/form-data": CoverUploadSerializer},
        responses=DeckAdminSerializer,
        summary="PDF 1-sahifasidan muqova (admin brauzeri pdf.js bilan chizib yuboradi)",
    )
    def post(self, request, pk):
        body = CoverUploadSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        with transaction.atomic():
            deck = _get(pk)
            services.set_page_cover(deck, body.validated_data["cover"])
        return Response(_serialize(deck))


class DeckRenderView(APIView):
    permission_classes = [IsEditor]

    @extend_schema(
        operation_id="admin_decks_render",
        tags=ADMIN_TAG,
        request=None,
        responses=DeckAdminSerializer,
        summary="PPTX shablonli taqdimotni qayta tayyorlash (xato bo'lganda). Shablonsiz — 409 "
        "`not_pptx_deck`",
    )
    def post(self, request, pk):
        with transaction.atomic():
            deck = _get(pk)
            if not deck.pptx_template_id:
                raise NotPptxDeck()
            pptx_services.queue_render(deck)
        deck.refresh_from_db()
        return Response(_serialize(deck))


# --- PPTX shablonlar ---


class NotPptxDeck(APIException):
    status_code = 409
    default_code = "not_pptx_deck"
    default_detail = "Taqdimot PPTX shablonda emas."


def _templates():
    return PptxTemplate.objects.annotate(deck_count=Count("decks"))


class PptxTemplateListView(APIView):
    permission_classes = [IsEditor]
    parser_classes = [MultiPartParser]

    @extend_schema(
        operation_id="admin_deck_templates_list",
        tags=ADMIN_TAG,
        responses=PptxTemplateSerializer(many=True),
        summary="PPTX shablonlar (paginatsiyasiz)",
    )
    def get(self, request):
        return Response(PptxTemplateSerializer(_templates(), many=True).data)

    @extend_schema(
        operation_id="admin_deck_templates_create",
        tags=ADMIN_TAG,
        request={"multipart/form-data": PptxTemplateUploadSerializer},
        responses={201: PptxTemplateSerializer},
        summary="PPTX shablon yuklash. Tekshiruv xatolari 400 `details.file`: "
        "`layout_missing:<maket>`, `placeholder_missing:<maket>:<joy>`, `invalid_file`, "
        "`unsafe_archive`, `file_too_large`",
    )
    def post(self, request):
        body = PptxTemplateUploadSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        data = body.validated_data
        with transaction.atomic():
            template = pptx_services.create_template(
                request.user, name=data["name"], subject=data["subject"], upload=data["file"]
            )
            audit.record(
                request.user,
                "create",
                "deck_template",
                template.pk,
                label=template.name[:60],
                request=request,
            )
        return Response(PptxTemplateSerializer(_templates().get(pk=template.pk)).data, status=201)


class PptxTemplateDetailView(APIView):
    permission_classes = [IsAdmin]

    @extend_schema(
        operation_id="admin_deck_templates_destroy",
        tags=ADMIN_TAG,
        responses={204: None},
        summary="O'chirish (faqat admin). Taqdimotlarda ishlatilsa — 409 `template_in_use`",
    )
    def delete(self, request, pk):
        with transaction.atomic():
            template = PptxTemplate.objects.select_for_update().filter(pk=pk).first()
            if template is None:
                raise NotFound()
            audit.record(
                request.user, "delete", "deck_template", template.pk, label=template.name[:60],
                request=request,
            )  # fmt: skip
            pptx_services.delete_template(template)
        return Response(status=204)


class PptxTemplateSampleView(APIView):
    permission_classes = [IsEditor]

    @extend_schema(
        operation_id="admin_deck_templates_sample",
        tags=ADMIN_TAG,
        responses={(200, PPTX_MIME): OpenApiTypes.BINARY},
        summary="Namuna shablon: 8 ta maket, matn joylari belgilangan bo'sh `.pptx`",
    )
    def get(self, request):
        response = HttpResponse(build_template(), content_type=PPTX_MIME)
        response["Content-Disposition"] = 'attachment; filename="darslik365-shablon.pptx"'
        response["Cache-Control"] = "private, max-age=300"
        return response
