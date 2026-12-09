from django.db.models import Count
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework.generics import GenericAPIView, ListCreateAPIView, RetrieveUpdateDestroyAPIView
from rest_framework.parsers import MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.content import admin_services
from apps.core.permissions import IsRole

from . import services
from .serializers import (
    TeacherGameCheckRequestSerializer,
    TeacherGameCheckResultSerializer,
    TeacherGameListSerializer,
    TeacherGamePlaySerializer,
    TeacherGameSerializer,
    TeacherGameUploadRequestSerializer,
    TeacherGameUploadResultSerializer,
)

TAGS = ["teacher-games"]
IsTeacher = IsRole("teacher")
NO_STORE = "private, no-store"


class TeacherGameListCreateView(ListCreateAPIView):
    permission_classes = [IsTeacher]
    pagination_class = None
    filter_backends: list = []

    def get_serializer_class(self):
        return TeacherGameSerializer if self.request.method == "POST" else TeacherGameListSerializer

    def get_queryset(self):
        return (
            services.own_games(self.request.user)
            .annotate(question_count=Count("questions"))
            .order_by("-updated_at", "-created_at")
        )

    @extend_schema(
        operation_id="teacher_games_list",
        tags=TAGS,
        responses=TeacherGameListSerializer(many=True),
        summary="Ustozning o'z o'yinlari (admin o'yinlari va begonalarniki chiqmaydi)",
    )
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)

    @extend_schema(
        operation_id="teacher_games_create",
        tags=TAGS,
        request=TeacherGameSerializer,
        responses={201: TeacherGameSerializer},
    )
    def post(self, request, *args, **kwargs):
        return super().post(request, *args, **kwargs)


@extend_schema(tags=TAGS)
class TeacherGameDetailView(RetrieveUpdateDestroyAPIView):
    permission_classes = [IsTeacher]
    serializer_class = TeacherGameSerializer
    http_method_names = ["get", "put", "delete", "head", "options"]

    def get_queryset(self):
        return services.own_games(self.request.user).prefetch_related("questions__options")

    @extend_schema(operation_id="teacher_games_retrieve")
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)

    @extend_schema(operation_id="teacher_games_update")
    def put(self, request, *args, **kwargs):
        return super().put(request, *args, **kwargs)

    @extend_schema(operation_id="teacher_games_destroy")
    def delete(self, request, *args, **kwargs):
        return super().delete(request, *args, **kwargs)


class TeacherGamePlayView(GenericAPIView):
    permission_classes = [IsTeacher]
    serializer_class = TeacherGamePlaySerializer

    def get_queryset(self):
        return services.own_games(self.request.user).annotate(question_count=Count("questions"))

    @extend_schema(
        operation_id="teacher_games_play",
        tags=TAGS,
        parameters=[
            OpenApiParameter(
                "count", OpenApiTypes.INT, description="Savollar soni (4–40, standart 16)"
            )
        ],
        responses=TeacherGamePlaySerializer,
        summary="Tasodifiy savollar (variantlar aralashgan); `is_correct` o'rniga `answer_token`",
    )
    def get(self, request, pk):
        game = self.get_object()
        count = services.clamp_count(_int_param(request, "count"))
        data = {"game": game, "questions": services.random_questions(game, count)}
        response = Response(TeacherGamePlaySerializer(data, context={"request": request}).data)
        response["Cache-Control"] = NO_STORE
        return response


class TeacherGameCheckView(APIView):
    permission_classes = [IsTeacher]

    @extend_schema(
        operation_id="teacher_games_check",
        tags=TAGS,
        request=TeacherGameCheckRequestSerializer,
        responses=TeacherGameCheckResultSerializer,
        summary="Javobni tekshirish (faqat o'z o'yini savoli)",
    )
    def post(self, request):
        body = TeacherGameCheckRequestSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        result = services.check_answer(
            request.user, body.validated_data["answer_token"], body.validated_data["option_id"]
        )
        return Response(TeacherGameCheckResultSerializer(result).data)


def _int_param(request, name: str) -> int | None:
    try:
        return int(request.query_params.get(name, ""))
    except ValueError:
        return None


class UploadView(APIView):
    """Savol rasmi: ustoz yuklaydi, natijadagi `path` o'yin yozilganda beriladi."""

    permission_classes = [IsTeacher]
    parser_classes = [MultiPartParser]

    @extend_schema(
        operation_id="teacher_games_uploads_create",
        tags=TAGS,
        request={"multipart/form-data": TeacherGameUploadRequestSerializer},
        responses={201: TeacherGameUploadResultSerializer},
    )
    def post(self, request):
        body = TeacherGameUploadRequestSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        result = admin_services.store_upload(body.validated_data["file"], "image")
        return Response({"path": result["path"], "url": result["url"]}, status=201)
