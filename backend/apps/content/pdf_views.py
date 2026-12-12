"""Ochiq PDF darsliklar API'si: katalog, imzolangan o'qish URL'i va (dev) Range bilan fayl."""

import re
from email.utils import formatdate

from django.core.files.storage import default_storage
from django.db.models import Count, Exists, OuterRef, Q
from django.http import HttpResponse, StreamingHttpResponse
from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import generics
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.file_access import FILE_URL_THROTTLES, check_origin, log_file_url

from . import pdf_storage as storage
from .book_map import map_items
from .cache import is_staff, public_cached
from .models import BookKind, BookLanguage, PdfBook, PdfBookChapter, Subject, SubjectGroup
from .pdf_serializers import (
    BookMapSerializer,
    ChapterHitSerializer,
    PdfBookDetailSerializer,
    PdfBookSerializer,
    PdfFileUrlSerializer,
)
from .pdf_services import public_pdf_books, visible_pdf_books
from .serializers import SubjectSerializer
from .views import GRADE_PARAM, SUBJECT_PARAM, PublicView, _int_param

TAGS = ["content"]
CHUNK = 64 * 1024
RANGE_RE = re.compile(r"^bytes=(\d*)-(\d*)$")


def _choice_list(request, name: str, allowed) -> list[str]:
    """`?group=exact,natural` (yoki takrorlangan parametr) → tekshirilgan qiymatlar ro'yxati."""
    values = [
        part.strip()
        for raw in request.query_params.getlist(name)
        for part in raw.split(",")
        if part.strip()
    ]
    if any(value not in allowed for value in values):
        raise ValidationError({name: ["invalid"]})
    return values


class PdfBookListView(PublicView, generics.ListAPIView):
    serializer_class = PdfBookSerializer
    filter_backends: list = []

    def get_queryset(self):
        request = self.request
        books = public_pdf_books().annotate(
            has_map=Exists(PdfBookChapter.objects.filter(book=OuterRef("pk")))
        )
        if (grade := _int_param(request, "grade")) is not None:
            books = books.filter(grade=grade)
        if subject := request.query_params.get("subject"):
            books = books.filter(subject__slug=subject)
        if groups := _choice_list(request, "group", SubjectGroup.values):
            books = books.filter(subject__group__in=groups)
        if language := request.query_params.get("language"):
            if language not in BookLanguage.values:
                raise ValidationError({"language": ["invalid"]})
            books = books.filter(language=language)
        if kind := request.query_params.get("kind"):
            if kind not in BookKind.values:
                raise ValidationError({"kind": ["invalid"]})
            books = books.filter(kind=kind)
        if query := request.query_params.get("q", "").strip():
            books = books.filter(
                Q(title__uz__icontains=query)
                | Q(title__ru__icontains=query)
                | Q(title__en__icontains=query)
            )
        if request.query_params.get("ordering") == "newest":
            return books.order_by("-created_at", "pk")
        return books.order_by("grade", "subject__order", "-created_at", "pk")

    @extend_schema(
        operation_id="pdf_books_list",
        parameters=[
            GRADE_PARAM,
            SUBJECT_PARAM,
            OpenApiParameter("q", OpenApiTypes.STR, description="Kitob nomi bo'yicha"),
            OpenApiParameter(
                "group",
                OpenApiTypes.STR,
                description=(
                    "Fan guruhi: `exact|natural|language|social|arts`; "
                    "bir nechta bo'lsa vergul bilan"
                ),
            ),
            OpenApiParameter(
                "language",
                OpenApiTypes.STR,
                enum=list(BookLanguage.values),
                description="Kitob tili",
            ),
            OpenApiParameter(
                "kind",
                OpenApiTypes.STR,
                enum=list(BookKind.values),
                description="Darslik turi: kitob yoki daftar",
            ),
            OpenApiParameter(
                "ordering",
                OpenApiTypes.STR,
                enum=["newest"],
                description="`newest` — so'nggi qo'shilganlar birinchi (standart: sinf va fan bo'yicha)",  # noqa: E501
            ),
        ],
        summary="PDF darsliklar (sahifalangan)",
        tags=TAGS,
    )
    @public_cached
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)


class PdfBookSubjectListView(PublicView, APIView):
    @extend_schema(
        operation_id="pdf_books_subjects_list",
        parameters=[
            GRADE_PARAM,
            OpenApiParameter(
                "include_empty",
                OpenApiTypes.BOOL,
                description="true — kitobi yo'q fanlar ham qaytadi (admin paneldagi barcha fanlar)",
            ),
        ],
        responses=SubjectSerializer(many=True),
        summary=(
            "PDF darsligi bor fanlar (ixtiyoriy: sinf bo'yicha), `books_count` — PDF soni; "
            "`include_empty=true` — admin paneldagi barcha fanlar"
        ),
        tags=TAGS,
    )
    @public_cached
    def get(self, request):
        visible = public_pdf_books()
        grade = _int_param(request, "grade")
        if grade is not None:
            visible = visible.filter(grade=grade)
        counts = dict(
            visible.order_by()
            .values("subject_id")
            .annotate(n=Count("pk"))
            .values_list("subject_id", "n")
        )
        subjects = Subject.objects.order_by("order", "slug")
        if request.query_params.get("include_empty") == "true":
            if grade is not None:
                subjects = subjects.filter(grades__contains=[grade])
        else:
            subjects = [s for s in subjects if s.pk in counts]
        subjects = list(subjects)
        for subject in subjects:
            subject.books_count = counts.get(subject.pk, 0)
        return Response(SubjectSerializer(subjects, many=True).data)


def _visible_book_or_404(request, pk) -> PdfBook:
    book = visible_pdf_books(request).filter(pk=pk).first()
    if book is None:
        raise NotFound("Kitob topilmadi.")
    return book


class PdfBookDetailView(PublicView, APIView):
    @extend_schema(
        operation_id="pdf_books_retrieve",
        responses=PdfBookDetailSerializer,
        summary="PDF darslik",
        tags=TAGS,
    )
    @public_cached
    def get(self, request, pk):
        book = _visible_book_or_404(request, pk)
        return Response(PdfBookDetailSerializer(book, context={"request": request}).data)


class PdfBookMapView(PublicView, APIView):
    """Redis'da keshlanmaydi: savollar va taqdimot nashri kontent versiyasini almashtirmaydi."""

    @extend_schema(
        operation_id="pdf_books_map",
        responses=BookMapSerializer,
        summary="Kitob xaritasi: mavzularning foni, o'yini va taqdimoti",
        tags=TAGS,
    )
    def get(self, request, pk):
        book = _visible_book_or_404(request, pk)
        response = Response(BookMapSerializer({"items": map_items(book)}).data)
        # Staff yashirin kitobni ham ko'radi — bu javob umumiy keshga tushmasin.
        response["Cache-Control"] = (
            "private, no-store" if is_staff(request.user) else "public, max-age=60"
        )
        response["Vary"] = "Authorization"
        return response


CHAPTER_HITS = 8


class PdfChapterSearchView(PublicView, APIView):
    @extend_schema(
        operation_id="pdf_books_chapter_search",
        parameters=[OpenApiParameter("q", OpenApiTypes.STR, description="Bo'lim nomi (2+ belgi)")],
        responses=ChapterHitSerializer(many=True),
        summary="Mundarija bo'limlari bo'yicha qidiruv (ko'rinadigan kitoblarda)",
        tags=TAGS,
    )
    @public_cached
    def get(self, request):
        query = request.query_params.get("q", "").strip()
        if len(query) < 2:
            return Response([])
        rows = (
            PdfBookChapter.objects.filter(book__in=public_pdf_books(), title__icontains=query)
            .select_related("book")
            .order_by("book__grade", "book_id", "order")[:CHAPTER_HITS]
        )
        return Response(ChapterHitSerializer(rows, many=True).data)


class PdfBookBySlugView(PublicView, APIView):
    @extend_schema(
        operation_id="pdf_books_retrieve_by_slug",
        responses=PdfBookDetailSerializer,
        summary="PDF darslik (slug bo'yicha: `9-sinf-algebra`)",
        tags=TAGS,
    )
    @public_cached
    def get(self, request, slug):
        book = visible_pdf_books(request).filter(slug=slug).first()
        if book is None:
            raise NotFound("Kitob topilmadi.")
        return Response(PdfBookDetailSerializer(book, context={"request": request}).data)


class PdfFileUrlView(PublicView, APIView):
    # O'qish URL'i: IP va foydalanuvchi bo'yicha alohida chegara (+ umumiy), origin tekshiruvi.
    throttle_classes = [*APIView.throttle_classes, *FILE_URL_THROTTLES]

    @extend_schema(
        operation_id="pdf_books_file_url",
        responses=PdfFileUrlSerializer,
        summary="Qisqa muddatli o'qish URL'i (keshlanmaydi)",
        tags=TAGS,
    )
    def get(self, request, pk):
        check_origin(request)
        book = _visible_book_or_404(request, pk)
        log_file_url(request, "pdf_book", book.pk)
        response = Response(PdfFileUrlSerializer(storage.read_url(book)).data)
        response["Cache-Control"] = "private, no-store"
        return response


def _parse_range(header: str, size: int) -> tuple[int, int] | None | str:
    """`(start, end)`, `None` (butun fayl) yoki `"invalid"` (416)."""
    match = RANGE_RE.match(header.strip())
    if not match:
        return None  # tushunarsiz yoki ko'p oraliqli so'rov — butun fayl
    first, last = match.groups()
    if not first and not last:
        return None
    if not first:  # oxirgi N bayt
        length = int(last)
        if length == 0:
            return "invalid"
        return max(size - length, 0), size - 1
    start = int(first)
    end = min(int(last), size - 1) if last else size - 1
    if start >= size or start > end:
        return "invalid"
    return start, end


def _iterate(key: str, start: int, end: int):
    remaining = end - start + 1
    with default_storage.open(key, "rb") as handle:
        handle.seek(start)
        while remaining > 0:
            chunk = handle.read(min(CHUNK, remaining))
            if not chunk:
                break
            remaining -= len(chunk)
            yield chunk


def _serve_ranged(request, key: str, etag_seed: str, modified: float, filename: str = ""):
    """Lokal saqlashdagi faylni HTTP Range (206/416) va ETag (304) bilan beradi."""
    size = default_storage.size(key)
    etag = f'"{etag_seed}-{size}"'
    base = {
        "Accept-Ranges": "bytes",
        "ETag": etag,
        "Cache-Control": "private, max-age=600",
        "Content-Disposition": storage.content_disposition(filename or None),
        "Last-Modified": formatdate(modified, usegmt=True),
    }
    if request.META.get("HTTP_IF_NONE_MATCH") == etag:
        response = HttpResponse(status=304)
        for name, value in base.items():
            response[name] = value
        return response

    header = request.META.get("HTTP_RANGE", "")
    if_range = request.META.get("HTTP_IF_RANGE")
    window = None if (if_range and if_range != etag) else _parse_range(header, size)
    if window == "invalid":
        response = HttpResponse(status=416)
        response["Content-Range"] = f"bytes */{size}"
        return response

    start, end = window if window else (0, size - 1)
    response = StreamingHttpResponse(
        _iterate(key, start, end),
        status=206 if window else 200,
        content_type=storage.PDF_MIME,
    )
    response["Content-Length"] = str(end - start + 1)
    if window:
        response["Content-Range"] = f"bytes {start}-{end}/{size}"
    for name, value in base.items():
        response[name] = value
    return response


class PdfFileView(APIView):
    """Faqat lokal (dev) saqlashda: imzolangan token bilan, HTTP Range qo'llab-quvvatlanadi.

    S3-mos saqlashda fayl obyekt saqlashning o'zidan imzolangan URL bilan beriladi.
    """

    authentication_classes: list = []
    permission_classes: list = []
    throttle_classes: list = []

    @extend_schema(exclude=True)
    def get(self, request, pk):
        if storage.is_remote():
            raise NotFound()
        book = PdfBook.objects.filter(pk=pk).exclude(file="").first()
        token = request.query_params.get("token", "")
        key = storage.file_token_key(token, book) if book is not None else None
        if key is None:
            raise NotFound()
        return _serve_ranged(
            request,
            key,
            book.pk.hex,
            book.updated_at.timestamp(),
            filename=request.query_params.get("download", "")[:200],
        )


def _chapter_with_slides_or_404(request, pk, chapter_id) -> tuple[PdfBook, PdfBookChapter]:
    """Ko'rinadigan kitobning prezentatsiyasi bor bo'limi (aks holda 404)."""
    book = _visible_book_or_404(request, pk)
    chapter = (
        PdfBookChapter.objects.filter(book=book, pk=chapter_id).exclude(slides_file="").first()
    )
    if chapter is None:
        raise NotFound("Prezentatsiya topilmadi.")
    return book, chapter


class PdfChapterSlidesUrlView(PublicView, APIView):
    throttle_classes = APIView.throttle_classes  # imzo berish: umumiy tezlik chegarasida

    @extend_schema(
        operation_id="pdf_books_chapter_slides_url",
        responses=PdfFileUrlSerializer,
        summary="Bo'lim prezentatsiyasining qisqa muddatli o'qish URL'i (keshlanmaydi)",
        tags=TAGS,
    )
    def get(self, request, pk, chapter_id):
        book, chapter = _chapter_with_slides_or_404(request, pk, chapter_id)
        response = Response(PdfFileUrlSerializer(storage.slides_read_url(book, chapter)).data)
        response["Cache-Control"] = "private, no-store"
        return response


class PdfChapterSlidesFileView(APIView):
    """Lokal (dev) saqlashda prezentatsiya fayli: imzolangan token, HTTP Range."""

    authentication_classes: list = []
    permission_classes: list = []
    throttle_classes: list = []

    @extend_schema(exclude=True)
    def get(self, request, pk, chapter_id):
        if storage.is_remote():
            raise NotFound()
        chapter = (
            PdfBookChapter.objects.filter(book_id=pk, pk=chapter_id).exclude(slides_file="").first()
        )
        token = request.query_params.get("token", "")
        if chapter is None or not storage.check_key_token(token, pk, chapter.slides_file):
            raise NotFound()
        modified = (chapter.slides_updated_at or timezone.now()).timestamp()
        return _serve_ranged(request, chapter.slides_file, chapter.pk.hex, modified)
