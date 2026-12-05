import contextlib
import uuid

from django.conf import settings
from django.db import transaction
from django.db.models import Case, Count, Exists, F, IntegerField, Max, OuterRef, Q, When
from django.db.models.functions import Coalesce
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema, extend_schema_view
from rest_framework import serializers, status
from rest_framework.exceptions import APIException, NotFound
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts import audit
from apps.content.admin_views import AdminViewSet, IsEditor
from apps.content.models import PdfBook, PdfBookChapter

from . import dashboard
from .admin_serializers import (
    GameDashboardCoverageTopicSerializer,
    GameDashboardCoverageTopicsQuerySerializer,
    GameDashboardSerializer,
    GameTopicAdminSerializer,
    GameTopicCreateSerializer,
    GameTopicUpdateSerializer,
    QuestionAdminSerializer,
    QuestionImportRequestSerializer,
    QuestionImportResultSerializer,
    QuestionReorderRequestSerializer,
    write_options,
)
from .models import GameTopic, Question, TopicKind

TAG = ["admin"]
TARGET = "question"
SNAPSHOT_FIELDS = ("text", "difficulty", "order", "is_active", "image")


def _label(question: Question) -> str:
    return question.text.get("uz", "")[:60]


def _questions(topic):
    return topic.questions.prefetch_related("options").order_by("order", "created_at")


class TopicMixin:
    """`topic_id` — `GameTopic` id'si. Darslik bo'limi id'si ham qabul qilinadi (pk'lar bir xil):
    mavzu hali bo'lmasa o'qishda bo'sh, yozishda (`create=True`) avtomatik yaratiladi."""

    permission_classes = [IsEditor]

    def get_topic(self, create: bool = True) -> GameTopic | None:
        topic_id = self.kwargs["topic_id"]
        topic = GameTopic.objects.select_related("chapter").filter(pk=topic_id).first()
        if topic is not None:
            return topic
        # Staff har qanday statusdagi kitob bo'limiga savol qo'sha oladi (qoralama ham).
        chapter = PdfBookChapter.objects.filter(pk=topic_id).first()
        if chapter is None:
            raise NotFound("Topic not found.")
        return GameTopic.for_chapter(chapter) if create else None


class TopicQuestionsView(TopicMixin, APIView):
    @extend_schema(
        operation_id="admin_topic_questions_list",
        tags=TAG,
        responses=QuestionAdminSerializer(many=True),
        summary="Mavzu savollari (hammasi, nofaollari ham), tartib bo'yicha",
    )
    def get(self, request, topic_id):
        topic = self.get_topic(create=False)
        if topic is None:
            return Response([])
        return Response(QuestionAdminSerializer(_questions(topic), many=True).data)

    @extend_schema(
        operation_id="admin_topic_questions_create",
        tags=TAG,
        request=QuestionAdminSerializer,
        responses={201: QuestionAdminSerializer},
    )
    def post(self, request, topic_id):
        topic = self.get_topic()
        body = QuestionAdminSerializer(data=request.data, context={"topic": topic})
        body.is_valid(raise_exception=True)
        with transaction.atomic():
            question = body.save()
            audit.record(
                request.user,
                "create",
                TARGET,
                question.pk,
                label=_label(question),
                after=audit.snapshot(question, SNAPSHOT_FIELDS),
                request=request,
            )
        return Response(QuestionAdminSerializer(question).data, status=201)


class TopicQuestionsReorderView(TopicMixin, APIView):
    @extend_schema(
        operation_id="admin_topic_questions_reorder",
        tags=TAG,
        request=QuestionReorderRequestSerializer,
        responses=QuestionAdminSerializer(many=True),
        summary="Tartib: mavzuning barcha savollari aynan bir martadan, yangi tartibda",
    )
    def post(self, request, topic_id):
        topic = self.get_topic()
        body = QuestionReorderRequestSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        ids = body.validated_data["ids"]
        existing = set(topic.questions.values_list("pk", flat=True))
        if len(ids) != len(set(ids)) or set(ids) != existing:
            raise serializers.ValidationError({"ids": ["ids_mismatch"]})
        with transaction.atomic():
            rows = {q.pk: q for q in topic.questions.select_for_update()}
            for order, pk in enumerate(ids):
                rows[pk].order = order
            Question.objects.bulk_update(rows.values(), ["order"])
            audit.record(
                request.user,
                "reorder",
                TARGET,
                topic.pk,
                label=topic.display_title,
                request=request,
            )
        return Response(QuestionAdminSerializer(_questions(topic), many=True).data)


class TopicQuestionsImportView(TopicMixin, APIView):
    @extend_schema(
        operation_id="admin_topic_questions_import",
        tags=TAG,
        request=QuestionImportRequestSerializer,
        responses=QuestionImportResultSerializer,
        summary="Ommaviy import (hammasi yoki hech biri); `dry_run` — faqat tekshirish",
    )
    def post(self, request, topic_id):
        topic = self.get_topic()
        body = QuestionImportRequestSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        items = body.validated_data["questions"]
        if body.validated_data["dry_run"]:
            return Response({"created": len(items), "dry_run": True})
        with transaction.atomic():
            last = topic.questions.aggregate(last=Max("order"))["last"]
            start = 0 if last is None else last + 1
            for index, item in enumerate(items):
                options = item.pop("options")
                question = Question.objects.create(topic=topic, order=start + index, **item)
                write_options(question, options)
            audit.record(
                request.user,
                "import",
                TARGET,
                topic.pk,
                label=topic.display_title,
                after={"count": len(items)},
                request=request,
            )
        return Response({"created": len(items), "dry_run": False})


@extend_schema_view(
    retrieve=extend_schema(operation_id="admin_questions_retrieve", tags=TAG),
    partial_update=extend_schema(operation_id="admin_questions_update", tags=TAG),
    destroy=extend_schema(operation_id="admin_questions_delete", tags=TAG),
)
class QuestionAdminViewSet(AdminViewSet):
    """Bitta savol: tahrirlash (variantlar bilan), faol/nofaol, o'chirish (faqat admin).
    Ro'yxat va yaratish mavzu ostida (`topics/{id}/questions/`), shuning uchun `list` ulanmagan."""

    target_type = TARGET
    snapshot_fields = SNAPSHOT_FIELDS
    serializer_class = QuestionAdminSerializer
    http_method_names = ["get", "patch", "delete", "head", "options"]
    queryset = Question.objects.prefetch_related("options")
    filter_backends: list = []

    def label(self, instance) -> str:
        return _label(instance)


# --- O'yin mavzulari ---

TOPIC_TARGET = "game_topic"
TOPIC_SNAPSHOT_FIELDS = ("title", "grade", "subject", "is_active", "chapter")


class TextbookTopicReadonly(APIException):
    status_code = status.HTTP_400_BAD_REQUEST
    default_code = "textbook_topic_readonly"
    default_detail = "Textbook topic is edited in the textbook."


def admin_topics():
    """Admin ro'yxati: savollar soni, faollari va o'ynaladimi (ommaviy qoida bilan bir xil)."""
    public_book = PdfBook.objects.published().filter(pk=OuterRef("chapter__book_id"))
    ready = Q(active_question_count__gte=settings.GAMES_MIN_QUESTIONS)
    visible = Q(chapter__isnull=False, book_public=True) | Q(chapter__isnull=True, is_active=True)
    return (
        GameTopic.objects.select_related("chapter__book__subject", "subject")
        .annotate(
            question_count=Count("questions"),
            active_question_count=Count("questions", filter=Q(questions__is_active=True)),
            book_public=Exists(public_book),
        )
        .annotate(
            playable=Case(When(ready & visible, then=True), default=False),
            sort_grade=Coalesce(F("chapter__book__grade"), F("grade")),
            sort_kind=Case(
                When(chapter__isnull=True, then=1), default=0, output_field=IntegerField()
            ),
        )
    )


# Frontend `topicReadiness` bilan bir xil holatlar.
TOPIC_STATUSES = ("playable", "needs", "hidden", "unpublished")


def filter_topic_status(qs, value: str):
    """`admin_topics()` annotatsiyalari bo'yicha holat filtri; noma'lum qiymat — e'tiborsiz."""
    if value not in TOPIC_STATUSES:
        return qs
    if value == "playable":
        return qs.filter(playable=True)
    hidden = Q(chapter__isnull=True, is_active=False)
    if value == "hidden":
        return qs.filter(hidden, playable=False)
    qs = qs.filter(playable=False).exclude(hidden)
    enough = Q(active_question_count__gte=settings.GAMES_MIN_QUESTIONS)
    return qs.exclude(enough) if value == "needs" else qs.filter(enough)


@extend_schema_view(
    list=extend_schema(
        operation_id="admin_game_topics_list",
        tags=TAG,
        parameters=[
            OpenApiParameter("q", OpenApiTypes.STR, description="Mavzu yoki darslik nomi"),
            OpenApiParameter("grade", OpenApiTypes.INT, description="Sinf (1..11)"),
            OpenApiParameter("kind", OpenApiTypes.STR, enum=list(TopicKind.values)),
            OpenApiParameter("book", OpenApiTypes.UUID, description="Darslik id'si"),
            OpenApiParameter(
                "subject",
                OpenApiTypes.STR,
                description="Fan slug'i (darslikdan yoki erkin mavzudan)",
            ),
            OpenApiParameter(
                "status",
                OpenApiTypes.STR,
                enum=list(TOPIC_STATUSES),
                description="Holat: o'ynaladi, savol kerak, yashirin (erkin), nashr qilinmagan",
            ),
        ],
    ),
    retrieve=extend_schema(operation_id="admin_game_topics_retrieve", tags=TAG),
    create=extend_schema(
        operation_id="admin_game_topics_create",
        tags=TAG,
        request=GameTopicCreateSerializer,
        responses={201: GameTopicAdminSerializer, 200: GameTopicAdminSerializer},
        summary="Erkin mavzu {title, grade, subject?} yoki darslik mavzusi {chapter_id} "
        "(bo'lim uchun mavjud bo'lsa — o'sha, 200)",
    ),
    partial_update=extend_schema(
        operation_id="admin_game_topics_update",
        tags=TAG,
        request=GameTopicUpdateSerializer,
        responses=GameTopicAdminSerializer,
        summary="Faqat erkin mavzu (darslik mavzusi — 400 textbook_topic_readonly)",
    ),
    destroy=extend_schema(operation_id="admin_game_topics_delete", tags=TAG),
)
class GameTopicAdminViewSet(AdminViewSet):
    """O'yin mavzulari: darslik bo'limiga bog'liq yoki erkin. O'chirish savollarni ham o'chiradi."""

    target_type = TOPIC_TARGET
    snapshot_fields = TOPIC_SNAPSHOT_FIELDS
    serializer_class = GameTopicAdminSerializer
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]
    filter_backends: list = []

    def label(self, instance) -> str:
        return instance.display_title[:60]

    def get_queryset(self):
        qs = admin_topics()
        params = self.request.query_params
        grade = params.get("grade", "")
        if grade.isdigit() and 1 <= int(grade) <= 11:
            qs = qs.filter(sort_grade=int(grade))
        if params.get("kind") == TopicKind.FREE:
            qs = qs.filter(chapter__isnull=True)
        elif params.get("kind") == TopicKind.TEXTBOOK:
            qs = qs.filter(chapter__isnull=False)
        with contextlib.suppress(KeyError, ValueError):
            qs = qs.filter(chapter__book_id=uuid.UUID(params["book"]))
        subject = params.get("subject", "").strip()[:80]
        if subject:
            qs = qs.filter(Q(chapter__book__subject__slug=subject) | Q(subject__slug=subject))
        qs = filter_topic_status(qs, params.get("status", ""))
        query = params.get("q", "").strip()[:100]
        if query:
            qs = qs.filter(
                Q(title__icontains=query)
                | Q(chapter__title__icontains=query)
                | Q(chapter__book__title__uz__icontains=query)
                | Q(chapter__book__title__ru__icontains=query)
                | Q(chapter__book__title__en__icontains=query)
            )
        return qs.order_by(
            "sort_grade",
            "sort_kind",
            "chapter__book__subject__order",
            "chapter__book_id",
            "chapter__order",
            "chapter__page",
            "title",
        )

    def _respond(self, topic, status_code=status.HTTP_200_OK):
        fresh = admin_topics().get(pk=topic.pk)
        return Response(GameTopicAdminSerializer(fresh).data, status=status_code)

    def create(self, request, *args, **kwargs):
        body = GameTopicCreateSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        data = body.validated_data
        chapter = data.get("chapter")
        if chapter is not None and GameTopic.objects.filter(pk=chapter.pk).exists():
            return self._respond(GameTopic.objects.get(pk=chapter.pk))
        with transaction.atomic():
            if chapter is not None:
                topic = GameTopic.objects.create(pk=chapter.pk, chapter=chapter)
            else:
                topic = GameTopic.objects.create(**data)
            self.log("create", topic, after=self.snap(topic))
        return self._respond(topic, status.HTTP_201_CREATED)

    def partial_update(self, request, *args, **kwargs):
        topic = self.get_object()
        if topic.chapter_id:
            raise TextbookTopicReadonly()
        body = GameTopicUpdateSerializer(data=request.data, partial=True)
        body.is_valid(raise_exception=True)
        data = body.validated_data
        with transaction.atomic():
            before = self.snap(topic)
            for field, value in data.items():
                setattr(topic, field, value)
            topic.save()
            self.log("update", topic, before=before, after=self.snap(topic))
        return self._respond(topic)


class GameDashboardView(APIView):
    """O'yinlar dashboard'i: o'ynalish statistikasi (`days` — 7|30|90) va savollar qamrovi."""

    permission_classes = [IsEditor]

    @extend_schema(
        operation_id="admin_games_dashboard",
        tags=TAG,
        parameters=[
            OpenApiParameter(
                "days", OpenApiTypes.INT, enum=list(dashboard.PERIODS), description="Davr (kun)"
            )
        ],
        responses=GameDashboardSerializer,
    )
    def get(self, request):
        days = request.query_params.get("days", "")
        period = int(days) if days.isdigit() else dashboard.DEFAULT_PERIOD
        return Response(GameDashboardSerializer(dashboard.dashboard(period)).data)


class GameDashboardTopicsView(APIView):
    """Qamrovdagi bitta darslik mavzulari (`book` yo'q — sinfning erkin mavzulari); ochilganda."""

    permission_classes = [IsEditor]

    @extend_schema(
        operation_id="admin_games_dashboard_topics",
        tags=TAG,
        parameters=[GameDashboardCoverageTopicsQuerySerializer],
        responses=GameDashboardCoverageTopicSerializer(many=True),
    )
    def get(self, request):
        query = GameDashboardCoverageTopicsQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        params = query.validated_data
        rows = dashboard.coverage_topics(params["days"], params["grade"], params["book"])
        return Response(GameDashboardCoverageTopicSerializer(rows, many=True).data)
