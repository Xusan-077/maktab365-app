"""Admin (editor+admin): barcha taqdimotlar (`template`, `json` — PPTX shablon, `pdf`, `html`)
bitta API'da — `/api/v1/admin/presentations/…`: CRUD, nashr, fayllar, PPTX shablonlar,
JSON tekshiruv/import/eksport, namunalar.

O'chirish va nashrdan qaytarish — faqat admin (kitoblar kabi). Audit `presentation`."""

import re

from django.conf import settings
from django.db import transaction
from django.db.models import Count, Q
from django.http import HttpResponse
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import serializers
from rest_framework.exceptions import APIException, NotFound, ValidationError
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

from . import authoring, dashboard, pptx_services, services, storage
from .deck.registry import describe, sample_deck
from .models import DeckPreview, LayoutFill, PptxTemplate, Presentation, TemplateKind
from .pptx_rules import PPTX_MIME
from .pptx_sample import build_design_template
from .serializers import (
    CoverUploadSerializer,
    DeckExportSerializer,
    DeckImportPreviewSerializer,
    DeckImportRequestSerializer,
    DeckPreviewRequestSerializer,
    DeckPreviewSerializer,
    DeckValidateRequestSerializer,
    DeckValidateResponseSerializer,
    HtmlThemeSerializer,
    HtmlUploadSerializer,
    PptxTemplateDesignUpdateSerializer,
    PptxTemplateSerializer,
    PptxTemplateThemePreviewSerializer,
    PptxTemplateUploadSerializer,
    PresentationAdminSerializer,
    PresentationCreateSerializer,
    PresentationDashboardSerializer,
    PresentationDownloadSerializer,
    PresentationListQuerySerializer,
    PresentationUpdateSerializer,
    SlideLayoutsSerializer,
    SlideTypesSerializer,
    TemplateAutofillSerializer,
    TemplateBaseSerializer,
    backgrounds_data,
    html_theme_data,
)
from .services import SAMPLE_SUBJECTS

TAG = ["admin"]
TARGET = "presentation"
SNAPSHOT_FIELDS = (
    "title",
    "topic",
    "subject_slug",
    "grade",
    "subject",
    "theme_override",
    "status",
    "source",
    "pptx_template_id",
)


def _admin_presentations():
    return Presentation.objects.select_related("chapter__book__subject")


def _get(pk) -> Presentation:
    presentation = _admin_presentations().filter(pk=pk).first()
    if presentation is None:
        raise NotFound()
    return presentation


def _serialize(presentation: Presentation) -> dict:
    return PresentationAdminSerializer(presentation).data


def _record(request, action: str, presentation: Presentation, before=None) -> None:
    audit.record(
        request.user,
        action,
        TARGET,
        presentation.pk,
        label=(presentation.title or presentation.topic)[:60],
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
        summary="Barcha taqdimotlar (`?q=&status=&source=&subject=&theme=&grade=&book=`), "
        "oxirgi o'zgargan birinchi",
    )
    def get(self, request):
        query = PresentationListQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        params = query.validated_data
        queryset = _admin_presentations().order_by("-updated_at")
        for param, field in (
            ("status", "status"),
            ("source", "source"),
            ("subject", "subject_slug"),
            ("theme", "subject"),
            ("grade", "grade"),
            ("book", "chapter__book_id"),
        ):
            if params.get(param):
                queryset = queryset.filter(**{field: params[param]})
        if params.get("q"):
            term = params["q"]
            queryset = queryset.filter(
                Q(title__icontains=term)
                | Q(topic__icontains=term)
                | Q(chapter__title__icontains=term)
                | Q(subject_slug__icontains=term)
            )
        paginator = DefaultPagination()
        page = paginator.paginate_queryset(queryset, request, view=self)
        titles = services.subject_titles(row.subject_slug for row in page)
        data = PresentationAdminSerializer(page, many=True, context={"subject_titles": titles})
        return paginator.get_paginated_response(data.data)

    @extend_schema(
        operation_id="admin_presentations_create",
        tags=TAG,
        request=PresentationCreateSerializer,
        responses={201: PresentationAdminSerializer},
        summary="Yaratish. `template`/`html` — darslik mavzusiga qoralama; `json` — `deck` "
        "tekshiriladi (400, `details` — yo'l → kodlar), PPTX'dan PDF fonda tayyorlanadi; `pdf` — "
        "fayl keyin `pdf/upload-*` bilan. Bitta mavzuga bitta — 409 `presentation_exists`",
    )
    def post(self, request):
        body = PresentationCreateSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        with transaction.atomic():
            presentation = authoring.create(request.user, body.validated_data)
            _record(request, "create", presentation)
        # PPTX shablonli: tayyorlash navbatga tranzaksiyadan keyin qo'yilgan.
        return Response(_serialize(_get(presentation.pk)), status=201)


class PresentationValidateView(APIView):
    permission_classes = [IsEditor]

    @extend_schema(
        operation_id="admin_presentations_validate",
        tags=TAG,
        request=DeckValidateRequestSerializer,
        responses=DeckValidateResponseSerializer,
        summary="PPTX shablonli (`json`) taqdimot JSON'ini saqlamasdan tekshirish (HTML "
        "tozalanadi); xatolar 200 javobda. `pptx_template` turi qoidalarni tanlaydi",
    )
    def post(self, request):
        body = DeckValidateRequestSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        template = None
        if body.validated_data.get("pptx_template"):
            template = authoring.get_pptx_template(body.validated_data["pptx_template"])
        slides, errors = authoring.validate_for(body.validated_data["deck"], template)
        return Response(
            {
                "valid": not errors,
                "slides": slides if not errors else [],
                "slide_count": len(slides),
                "errors": errors,
            }
        )


class PresentationAdminDetailView(APIView):
    def get_permissions(self):
        return [IsAdmin() if self.request.method == "DELETE" else IsEditor()]

    @extend_schema(
        operation_id="admin_presentations_retrieve", tags=TAG, responses=PresentationAdminSerializer
    )
    def get(self, request, pk):
        return Response(_serialize(_get(pk)))

    @extend_schema(
        operation_id="admin_presentations_update",
        tags=TAG,
        request=PresentationUpdateSerializer,
        responses=PresentationAdminSerializer,
        summary="Tahrirlash. `slides` (`template`) nashr qilinganda nashr qoidalaridan o'tishi "
        "shart; `deck`/`pptx_template` faqat `json` manbada (aks holda 400 `not_json_source`)",
    )
    def patch(self, request, pk):
        body = PresentationUpdateSerializer(data=request.data, partial=True)
        body.is_valid(raise_exception=True)
        with transaction.atomic():
            presentation = _get(pk)
            before = audit.snapshot(presentation, SNAPSHOT_FIELDS)
            authoring.update(presentation, body.validated_data)
            _record(request, "update", presentation, before)
        return Response(_serialize(_get(pk)))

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
        return Response(_serialize(presentation))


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
        return Response(_serialize(presentation))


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
        return Response(_serialize(presentation))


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
        return Response(_serialize(presentation))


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
        return Response(_serialize(presentation))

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
        return Response(_serialize(presentation))


class PresentationPublishView(APIView):
    permission_classes = [IsEditor]

    @extend_schema(
        operation_id="admin_presentations_publish",
        tags=TAG,
        request=None,
        responses=PresentationAdminSerializer,
        summary="Nashr. `template` — to'plam qoidalari (12–14 slayd, sarlavha/xayrlashuv, "
        "interaktiv, test); `pdf` — fayl shart (409 `pdf_missing`), `html` — 409 `html_missing`",
    )
    def post(self, request, pk):
        with transaction.atomic():
            presentation = _get(pk)
            services.publish(presentation)
            _record(request, "publish", presentation)
        return Response(_serialize(presentation))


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
        return Response(_serialize(presentation))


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


class NotPptxDeck(APIException):
    status_code = 409
    default_code = "not_pptx_deck"
    default_detail = "Taqdimot PPTX shablonda emas."


class PresentationRenderView(APIView):
    permission_classes = [IsEditor]

    @extend_schema(
        operation_id="admin_presentations_render",
        tags=TAG,
        request=None,
        responses=PresentationAdminSerializer,
        summary="PPTX shablonli taqdimotni qayta tayyorlash (xato bo'lganda). Shablonsiz — 409 "
        "`not_pptx_deck`",
    )
    def post(self, request, pk):
        with transaction.atomic():
            presentation = _get(pk)
            if not presentation.pptx_template_id:
                raise NotPptxDeck()
            pptx_services.queue_render(presentation)
        return Response(_serialize(_get(pk)))


# --- PPTX shablonlar (`/admin/presentations/templates/…`) ---


def _templates():
    return PptxTemplate.objects.annotate(deck_count=Count("decks"))


class PptxTemplateListView(APIView):
    permission_classes = [IsEditor]
    parser_classes = [MultiPartParser]

    @extend_schema(
        operation_id="admin_presentation_templates_list",
        tags=TAG,
        responses=PptxTemplateSerializer(many=True),
        summary="PPTX shablonlar (paginatsiyasiz)",
    )
    def get(self, request):
        return Response(PptxTemplateSerializer(_templates(), many=True).data)

    @extend_schema(
        operation_id="admin_presentation_templates_create",
        tags=TAG,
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
                request.user,
                name=data["name"],
                subject=data["subject"],
                upload=data["file"],
                layout_from=data.get("layout_from") or None,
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
    def get_permissions(self):
        return [IsAdmin()] if self.request.method == "DELETE" else [IsEditor()]

    @extend_schema(
        operation_id="admin_presentation_templates_partial_update",
        tags=TAG,
        request=PptxTemplateDesignUpdateSerializer,
        responses=PptxTemplateSerializer,
        summary="`design` shablon sozlamasi: xavfsiz hudud, matn ohangi, fon slaydlari. "
        "Shablondagi taqdimotlar qayta tayyorlanadi. Kodlar: `design.not_design_template`, "
        "`design.safe_area_too_small`, `title_slide|content_slide.out_of_range`",
    )
    def patch(self, request, pk):
        body = PptxTemplateDesignUpdateSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        with transaction.atomic():
            template = PptxTemplate.objects.select_for_update().filter(pk=pk).first()
            if template is None:
                raise NotFound()
            data = dict(body.validated_data)
            new_name = data.pop("name", None)
            old_name = template.name
            before = dict(template.design)
            if new_name is not None and new_name.strip() != old_name:
                template.name = new_name.strip()
                template.save(update_fields=["name", "updated_at"])
                audit.record(
                    request.user, "update", "deck_template", template.pk, label=template.name[:60],
                    before={"name": old_name}, after={"name": template.name}, request=request,
                )  # fmt: skip
            if data:
                pptx_services.update_design(template, data)
                audit.record(
                    request.user, "update", "deck_template", template.pk, label=template.name[:60],
                    before={"design": before}, after={"design": template.design}, request=request,
                )  # fmt: skip
        return Response(PptxTemplateSerializer(_templates().get(pk=pk)).data)

    @extend_schema(
        operation_id="admin_presentation_templates_destroy",
        tags=TAG,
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


class PptxTemplateThemePreviewView(APIView):
    permission_classes = [IsEditor]

    @extend_schema(
        operation_id="admin_presentation_templates_theme_preview",
        tags=TAG,
        request=PptxTemplateThemePreviewSerializer,
        responses=HtmlThemeSerializer,
        summary="Shablon ko'rigi: sozlama o'zgarishi bilan HTML temasi, **saqlanmaydi** "
        "(LibreOffice'siz, fon rasmlari joriy). Kodlar: `design.*` (PATCH bilan bir xil), "
        "409 `theme_pending` — fon rasmlari hali chiqarilmagan",
    )
    def post(self, request, pk):
        body = PptxTemplateThemePreviewSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        template = PptxTemplate.objects.filter(pk=pk).first()
        if template is None:
            raise NotFound()
        theme = pptx_services.preview_theme(template, body.validated_data)
        return Response(html_theme_data(theme))


def _layouts_payload(template: PptxTemplate) -> dict:
    return {
        "slide_layouts": template.slide_layouts or {},
        "slide_backgrounds": backgrounds_data(template.slide_backgrounds),
    }


class PptxTemplateLayoutsView(APIView):
    permission_classes = [IsEditor]

    @extend_schema(
        operation_id="admin_presentation_templates_layouts_get",
        tags=TAG,
        responses=SlideLayoutsSerializer,
        summary="Shablonning HTML slayd elementlari maketi (bo'sh — standart)",
    )
    def get(self, request, pk):
        template = PptxTemplate.objects.filter(pk=pk).first()
        if template is None:
            raise NotFound()
        return Response(_layouts_payload(template))

    @extend_schema(
        operation_id="admin_presentation_templates_layouts_put",
        tags=TAG,
        request=SlideLayoutsSerializer,
        responses=SlideLayoutsSerializer,
        summary="Maketni to'liq almashtirish; `{}` — standartga qaytarish. 400 "
        "`details.<tur>.<element>.<maydon>`: `out_of_range`, `out_of_bounds`, `invalid_color`…",
    )
    def put(self, request, pk):
        body = SlideLayoutsSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        with transaction.atomic():
            template = PptxTemplate.objects.select_for_update().filter(pk=pk).first()
            if template is None:
                raise NotFound()
            before = template.slide_layouts or {}
            before_backgrounds = template.slide_backgrounds or {}
            template.slide_layouts = body.validated_data["slide_layouts"]
            fields = ["slide_layouts", "layout_fill", "updated_at"]
            if "slide_backgrounds" in body.validated_data:
                template.slide_backgrounds = body.validated_data["slide_backgrounds"]
                fields.append("slide_backgrounds")
            template.layout_fill = (
                LayoutFill.MANUAL
                if template.slide_layouts or template.slide_backgrounds
                else LayoutFill.NONE
            )
            template.save(update_fields=fields)
            pptx_services.rerender_decks(template)
            audit.record(
                request.user, "update", "deck_template", template.pk, label=template.name[:60],
                before={"slide_layouts": sorted(before),
                        "slide_backgrounds": sorted(before_backgrounds)},
                after={"slide_layouts": sorted(template.slide_layouts),
                       "slide_backgrounds": sorted(template.slide_backgrounds)},
                request=request,
            )  # fmt: skip
        return Response(_layouts_payload(template))


class PptxTemplateBaseView(APIView):
    permission_classes = [IsEditor]

    @extend_schema(
        operation_id="admin_presentation_templates_base_set",
        tags=TAG,
        request=TemplateBaseSerializer,
        responses=PptxTemplateSerializer,
        summary="Shablonni asosiy slayd maketi qilish (boshqasidan olinadi) yoki olib tashlash. "
        "Yangi shablonlar maketi shundan avtomatik to'ldiriladi. Kodlar: "
        "`is_base_layout.not_design_template`, `is_base_layout.layouts_empty`",
    )
    def put(self, request, pk):
        body = TemplateBaseSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        with transaction.atomic():
            template = PptxTemplate.objects.select_for_update().filter(pk=pk).first()
            if template is None:
                raise NotFound()
            pptx_services.set_base_layout(template, body.validated_data["is_base_layout"])
            audit.record(
                request.user, "update", "deck_template", template.pk, label=template.name[:60],
                after={"is_base_layout": template.is_base_layout}, request=request,
            )  # fmt: skip
        return Response(PptxTemplateSerializer(_templates().get(pk=pk)).data)


class PptxTemplateAutofillView(APIView):
    permission_classes = [IsEditor]

    @extend_schema(
        operation_id="admin_presentation_templates_autofill_layouts",
        tags=TAG,
        request=TemplateAutofillSerializer,
        responses=PptxTemplateSerializer,
        summary="Maketni qaytadan avtomatik to'ldirish: manba (asosiy) maketi nusxalanadi, matn "
        "ranglari shu shablon foniga moslanadi, `design.text_tone` fon bilan tenglanadi. Joriy "
        "maket ustiga yoziladi (tasdiqni frontend so'raydi). Kodlar: 409 `base_missing`, "
        "400 `invalid_source`, 409 `theme_pending` — fon hali tayyor emas",
    )
    def post(self, request, pk):
        body = TemplateAutofillSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        template = PptxTemplate.objects.filter(pk=pk).first()
        if template is None:
            raise NotFound()
        if template.kind != TemplateKind.DESIGN:
            raise ValidationError({"design": ["not_design_template"]})
        if not template.html_theme:
            raise pptx_services.ThemeUnavailable()
        source = body.validated_data.get("source")
        pptx_services.autofill_layouts(pk, str(source) if source else None, force=True)
        template = PptxTemplate.objects.get(pk=pk)
        pptx_services.rerender_decks(template)
        audit.record(
            request.user, "update", "deck_template", template.pk, label=template.name[:60],
            after={"slide_layouts": sorted(template.slide_layouts), "autofill": True},
            request=request,
        )  # fmt: skip
        return Response(PptxTemplateSerializer(_templates().get(pk=pk)).data)


class TemplateRerenderSerializer(serializers.Serializer):
    queued = serializers.IntegerField(read_only=True)


class PptxTemplateRerenderDecksView(APIView):
    permission_classes = [IsEditor]

    @extend_schema(
        operation_id="admin_presentation_templates_rerender_decks",
        tags=TAG,
        request=None,
        responses=TemplateRerenderSerializer,
        summary="Shablondagi hamma taqdimotni shablonning joriy holati (dizayn, maket, fon) "
        "bo'yicha qayta tayyorlash. `queued` — navbatga qo'yilganlar soni",
    )
    def post(self, request, pk):
        with transaction.atomic():
            template = PptxTemplate.objects.select_for_update().filter(pk=pk).first()
            if template is None:
                raise NotFound()
            queued = pptx_services.rerender_decks(template)
            audit.record(
                request.user, "update", "deck_template", template.pk, label=template.name[:60],
                after={"rerender_decks": queued}, request=request,
            )  # fmt: skip
        return Response({"queued": queued})


class PptxTemplateSampleView(APIView):
    permission_classes = [IsEditor]

    @extend_schema(
        operation_id="admin_presentation_templates_sample",
        tags=TAG,
        responses={(200, PPTX_MIME): OpenApiTypes.BINARY},
        summary="Namuna shablon: `title` va `content` maketlari (faqat fon), bo'sh `.pptx`",
    )
    def get(self, request):
        response = HttpResponse(build_design_template(), content_type=PPTX_MIME)
        response["Content-Disposition"] = 'attachment; filename="darslik365-shablon.pptx"'
        response["Cache-Control"] = "private, max-age=300"
        return response


class FileMissing(APIException):
    status_code = 404
    default_code = "file_missing"
    default_detail = "Bu formatdagi fayl yo'q."


def download_filename(presentation: Presentation, extension: str) -> str:
    """«Okeanlar va dengizlar - 6-sinf - Darslik365.pdf» (yo'l belgilarisiz)."""
    name = presentation.topic or presentation.title or "taqdimot"
    name = re.sub(r'[\\/:*?"<>|\s]+', " ", name).strip()[:80] or "taqdimot"
    return f"{name} - {presentation.grade}-sinf - Darslik365.{extension}"


class PresentationDownloadView(APIView):
    permission_classes = [IsEditor]

    @extend_schema(
        operation_id="admin_presentations_download",
        tags=TAG,
        parameters=[
            OpenApiParameter("kind", OpenApiTypes.STR, enum=["pdf", "pptx"], required=True)
        ],
        responses=PresentationDownloadSerializer,
        summary="Yuklab olish havolasi (`?kind=`): `pdf` (PDF manba yoki PPTX natijasi) yoki "
        "`pptx` (PPTX shablonli). Fayl yo'q — 404 `file_missing`",
    )
    def get(self, request, pk):
        presentation = _get(pk)
        kind = request.query_params.get("kind", "pdf")
        key = {"pdf": presentation.pdf_file, "pptx": presentation.pptx_file}.get(kind)
        if not key:
            raise FileMissing()
        filename = download_filename(presentation, kind)
        url = storage.download_url(key if isinstance(key, str) else key.name, filename)
        return Response({"url": url, "filename": filename})


class PresentationDashboardView(APIView):
    permission_classes = [IsEditor]

    @extend_schema(
        operation_id="admin_presentations_dashboard",
        tags=TAG,
        parameters=[OpenApiParameter("days", int, enum=list(dashboard.PERIODS))],
        responses=PresentationDashboardSerializer,
        summary="Taqdimotlar analitikasi: kontent holati, davrdagi ochilishlar, fan/sinf/manba "
        "kesimi, eng ko'p ochilganlar, e'tibor talab qiladiganlar va darsliklar qamrovi",
    )
    def get(self, request):
        raw = request.query_params.get("days", "")
        days = (
            int(raw)
            if raw.isdigit() and int(raw) in dashboard.PERIODS
            else (dashboard.DEFAULT_PERIOD)
        )
        return Response(PresentationDashboardSerializer(dashboard.dashboard(days)).data)


# --- Yangi tizim: type'lar va saqlashdan oldin ko'rish ---


class SlideTypesView(APIView):
    permission_classes = [IsEditor]

    @extend_schema(
        operation_id="admin_presentations_slide_types",
        tags=TAG,
        responses=SlideTypesSerializer,
        summary="Slayd type'lari (registry): namuna JSON va maydon chegaralari, to'plam qoidalari",
    )
    def get(self, request):
        return Response({**describe(), "sample_deck": sample_deck()})


def _preview_data(preview: DeckPreview) -> dict:
    return {
        "id": preview.pk,
        "render_status": preview.render_status,
        "render_error": preview.render_error,
        "page_count": preview.page_count,
        "pdf_url": storage.file_url(preview.pdf_file),
        "pptx_url": storage.file_url(preview.pptx_file),
        "warnings": preview.warnings,
        "created_at": preview.created_at,
    }


class DeckPreviewCreateView(APIView):
    permission_classes = [IsEditor]

    @extend_schema(
        operation_id="admin_presentations_preview_create",
        tags=TAG,
        request=DeckPreviewRequestSerializer,
        responses={201: DeckPreviewSerializer},
        summary="Saqlamasdan ko'rish: JSON + shablon → PPTX va PDF (1 kun saqlanadi). JSON "
        "xatolari — 400 (`validate/` bilan bir xil yo'llar). Fonda tayyorlansa `queued` qaytadi "
        "— `preview/{id}/` ni so'rang",
    )
    def post(self, request):
        body = DeckPreviewRequestSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        data = body.validated_data
        template = authoring.get_pptx_template(data["pptx_template"])
        slides = authoring.clean_deck(data["deck"], template)
        deck = data["deck"] if isinstance(data["deck"], dict) else {}
        topic = data.get("topic") or str(deck.get("topic") or "")
        preview = pptx_services.create_preview(request.user, template, slides, topic)
        preview.refresh_from_db()
        return Response(_preview_data(preview), status=201)


class DeckPreviewDetailView(APIView):
    permission_classes = [IsEditor]

    @extend_schema(
        operation_id="admin_presentations_preview_retrieve",
        tags=TAG,
        responses=DeckPreviewSerializer,
        summary="Ko'rinish holati va fayllari",
    )
    def get(self, request, pk):
        preview = DeckPreview.objects.filter(pk=pk).first()
        if preview is None:
            raise NotFound()
        return Response(_preview_data(preview))
