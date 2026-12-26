from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import Role
from apps.content.pdf_services import public_pdf_books
from apps.core.permissions import IsRole
from apps.core.throttling import StatsThrottle

from . import dashboard, overview, services, users
from .serializers import (
    AdminOverviewSerializer,
    BooksDashboardSerializer,
    StatEventSerializer,
    StatsSummarySerializer,
    UsersDashboardSerializer,
)


class BookStatEventView(APIView):
    """Anonim hisoblagich: kitob ochildi / sahifa ko'rildi. Faqat son; kirish talab qilinmaydi."""

    permission_classes = [AllowAny]
    authentication_classes: list = []
    throttle_classes = [StatsThrottle]

    @extend_schema(
        operation_id="pdf_books_stat_event",
        request=StatEventSerializer,
        responses={204: None},
        summary="Anonim statistika hodisasi (ochilish yoki sahifa)",
        tags=["content"],
    )
    def post(self, request, pk):
        body = StatEventSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        # Qoralama va noma'lum kitoblar hisoblanmaydi (jim 204: mavjudlik oshkor bo'lmasin).
        book = public_pdf_books().filter(pk=pk).first()
        if book is not None:
            if body.validated_data["kind"] == "open":
                services.record_open(book.pk)
            elif body.validated_data["page"] <= max(book.page_count, 1):
                services.record_page(book.pk, body.validated_data["page"])
        return Response(status=204)


class AdminStatsView(APIView):
    permission_classes = [IsRole(Role.EDITOR, Role.ADMIN)]

    @extend_schema(
        operation_id="admin_stats",
        parameters=[OpenApiParameter("days", int, enum=list(services.PERIODS))],
        responses=StatsSummarySerializer,
        tags=["admin"],
    )
    def get(self, request):
        raw = request.query_params.get("days", "7")
        days = int(raw) if raw.isdigit() and int(raw) in services.PERIODS else 7
        return Response(StatsSummarySerializer(services.summary(days)).data)


class AdminBooksDashboardView(APIView):
    """«Kitoblar → Analitika»: darsliklar va Kutubxona bitta javobda."""

    permission_classes = [IsRole(Role.EDITOR, Role.ADMIN)]

    @extend_schema(
        operation_id="admin_books_dashboard",
        parameters=[OpenApiParameter("days", int, enum=list(dashboard.PERIODS))],
        responses=BooksDashboardSerializer,
        summary="Kitoblar analitikasi: ko'rsatkichlar, kunlik ochilish/yuklab olish, sinf va fan "
        "kesimi, eng ko'p o'qilgan kitob va betlar, kamchiliklar, sinf × fan qamrovi, Kutubxona",
        tags=["admin"],
    )
    def get(self, request):
        raw = request.query_params.get("days", "")
        days = int(raw) if raw.isdigit() and int(raw) in dashboard.PERIODS else None
        return Response(
            BooksDashboardSerializer(dashboard.dashboard(days or dashboard.DEFAULT_PERIOD)).data
        )


class AdminOverviewView(APIView):
    """Admin bosh sahifasi: butun platforma bo'yicha ko'rsatkichlar va faollik."""

    permission_classes = [IsRole(Role.EDITOR, Role.ADMIN)]

    @extend_schema(
        operation_id="admin_overview",
        parameters=[OpenApiParameter("days", int, enum=list(overview.PERIODS))],
        responses=AdminOverviewSerializer,
        summary="Umumiy ko'rinish: foydalanuvchilar, kunlik faollik, oldingi davr bilan "
        "solishtirish, kontent tayyorligi, fanlar",
        tags=["admin"],
    )
    def get(self, request):
        raw = request.query_params.get("days", "")
        days = int(raw) if raw.isdigit() and int(raw) in overview.PERIODS else None
        return Response(
            AdminOverviewSerializer(overview.overview(days or overview.DEFAULT_PERIOD)).data
        )


class AdminUsersDashboardView(APIView):
    """«Foydalanuvchilar → Analitika» — shaxsiy ma'lumot bor, shuning uchun faqat admin."""

    permission_classes = [IsRole(Role.ADMIN)]

    @extend_schema(
        operation_id="admin_users_dashboard",
        parameters=[OpenApiParameter("days", int, enum=list(users.PERIODS))],
        responses=UsersDashboardSerializer,
        summary="Foydalanuvchilar analitikasi: o'sish, kunlik faollik, rol, kirish usuli, sinf, "
        "viloyat, maktablar, bo'limlardan foydalanish va eng faol foydalanuvchilar",
        tags=["admin"],
    )
    def get(self, request):
        raw = request.query_params.get("days", "")
        days = int(raw) if raw.isdigit() and int(raw) in users.PERIODS else users.DEFAULT_PERIOD
        return Response(UsersDashboardSerializer(users.dashboard(days)).data)
