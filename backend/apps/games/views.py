from django.conf import settings
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework.exceptions import NotFound
from rest_framework.generics import ListAPIView
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.content.cache import public_cached
from apps.content.views import GRADE_PARAM, SUBJECT_PARAM, _int_param
from apps.core.permissions import IsLearner

from . import services
from .models import GameSession
from .serializers import (
    CheckAnswerRequestSerializer,
    CheckAnswerSerializer,
    GameQuestionsSerializer,
    GameSessionSerializer,
    GameTopicFacetsSerializer,
    GameTopicSerializer,
    SessionFinishRequestSerializer,
    SessionStartRequestSerializer,
    SessionStartSerializer,
)

TAGS = ["games"]
NO_STORE = "private, no-store"


TOPIC_FILTER_PARAMS = [
    OpenApiParameter(
        "q", OpenApiTypes.STR, description="Mavzu, fan yoki darslik nomi (barcha tillarda)"
    ),
    GRADE_PARAM,
    SUBJECT_PARAM,
]

PER_SUBJECT_MAX = 20


def _topic_filters(request) -> dict:
    params = request.query_params
    return {
        "query": params.get("q", "")[:100],
        "grade": _int_param(request, "grade"),
        "subject": params.get("subject", ""),
    }


class GameTopicListView(ListAPIView):
    """O'yin uchun mavzular: kamida `GAMES_MIN_QUESTIONS` faol savol, nashr qilingan kitobda."""

    permission_classes = [AllowAny]
    serializer_class = GameTopicSerializer
    filter_backends: list = []

    @extend_schema(
        operation_id="games_topics_list",
        tags=TAGS,
        parameters=[
            *TOPIC_FILTER_PARAMS,
            OpenApiParameter(
                "per_subject",
                OpenApiTypes.INT,
                description=(
                    f"Har fandan faqat birinchi N ta mavzu (1–{PER_SUBJECT_MAX}), fanlar tartibida"
                ),
            ),
        ],
    )
    @public_cached
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)

    def get_queryset(self):
        per_subject = _int_param(self.request, "per_subject")
        if per_subject is not None:
            per_subject = min(max(per_subject, 1), PER_SUBJECT_MAX)
        return services.search_topics(**_topic_filters(self.request), per_subject=per_subject)


class GameTopicFacetsView(APIView):
    """`/games` filtrlari: o'ynasa bo'ladigan mavzusi bor sinflar va fanlar (soni bilan)."""

    permission_classes = [AllowAny]

    @extend_schema(
        operation_id="games_topics_facets",
        tags=TAGS,
        parameters=TOPIC_FILTER_PARAMS,
        responses=GameTopicFacetsSerializer,
    )
    @public_cached
    def get(self, request):
        return Response(
            GameTopicFacetsSerializer(services.topic_facets(**_topic_filters(request))).data
        )


class GameTopicDetailView(APIView):
    permission_classes = [AllowAny]

    @extend_schema(
        operation_id="games_topic_retrieve",
        tags=TAGS,
        responses=GameTopicSerializer,
        summary="Bitta o'yin mavzusi va savollar soni (o'ynab bo'lmasa — 404)",
    )
    @public_cached
    def get(self, request, slug):
        topic = services.get_playable_topic(slug)
        return Response(GameTopicSerializer(topic, context={"request": request}).data)


class GameQuestionsView(APIView):
    permission_classes = [AllowAny]

    @extend_schema(
        operation_id="games_topic_questions",
        tags=TAGS,
        parameters=[
            OpenApiParameter(
                "count", OpenApiTypes.INT, description="Savollar soni (4–40, standart 16)"
            )
        ],
        responses=GameQuestionsSerializer,
        summary="Tasodifiy savollar (variantlar aralashgan); `is_correct` o'rniga `answer_token`",
    )
    def get(self, request, slug):
        topic = services.get_playable_topic(slug)
        count = _int_param(request, "count") or settings.GAMES_DEFAULT_QUESTIONS
        count = min(max(count, settings.GAMES_MIN_COUNT), settings.GAMES_MAX_COUNT)
        data = {"topic": topic, "questions": services.random_questions(topic, count)}
        response = Response(GameQuestionsSerializer(data, context={"request": request}).data)
        response["Cache-Control"] = NO_STORE
        return response


class CheckAnswerView(APIView):
    permission_classes = [AllowAny]

    @extend_schema(
        operation_id="games_check_answer",
        tags=TAGS,
        request=CheckAnswerRequestSerializer,
        responses=CheckAnswerSerializer,
    )
    def post(self, request):
        body = CheckAnswerRequestSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        result = services.check_answer(
            body.validated_data["answer_token"], body.validated_data["option_id"]
        )
        return Response(CheckAnswerSerializer(result).data)


class SessionStartView(APIView):
    permission_classes = [IsLearner]

    @extend_schema(
        operation_id="games_sessions_start",
        tags=TAGS,
        request=SessionStartRequestSerializer,
        responses={201: SessionStartSerializer},
        summary="O'yin boshlanishi (faqat statistika): hech narsa sarflamaydi, bloklanmaydi",
    )
    def post(self, request):
        body = SessionStartRequestSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        session = services.start_session(
            request.user, body.validated_data["game_type"], body.validated_data.get("topic")
        )
        return Response(SessionStartSerializer({"session_id": session.pk}).data, status=201)


class SessionFinishView(APIView):
    permission_classes = [IsLearner]

    @extend_schema(
        operation_id="games_sessions_finish",
        tags=TAGS,
        request=SessionFinishRequestSerializer,
        responses=GameSessionSerializer,
        summary="Natijani saqlash (bir marta; qayta — 409 `session_finished`)",
    )
    def post(self, request, pk):
        session = GameSession.objects.filter(pk=pk, user=request.user).first()
        if session is None:
            raise NotFound("Session not found.")
        body = SessionFinishRequestSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        session = services.finish_session(session, body.validated_data)
        return Response(GameSessionSerializer(session).data)
