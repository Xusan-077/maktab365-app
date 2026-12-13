from drf_spectacular.utils import extend_schema
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.permissions import IsLearner

from .quiz_serializers import (
    QuizAnswerRequestSerializer,
    QuizAnswerSerializer,
    QuizSessionSerializer,
    QuizStartRequestSerializer,
    XpSerializer,
)
from .services import quiz

TAGS = ["learning"]


class QuizStartView(APIView):
    permission_classes = [IsLearner]

    @extend_schema(
        operation_id="me_quiz_start",
        tags=TAGS,
        summary="Mavzu testini boshlash yoki davom ettirish",
        request=QuizStartRequestSerializer,
        responses=QuizSessionSerializer,
    )
    def post(self, request):
        body = QuizStartRequestSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        state = quiz.start_quiz(request.user, body.validated_data["chapter_id"])
        return Response(QuizSessionSerializer(state, context={"request": request}).data)


class QuizAnswerView(APIView):
    permission_classes = [IsLearner]

    @extend_schema(
        operation_id="me_quiz_answer",
        tags=TAGS,
        summary="Joriy savolga javob (takror so'rov o'sha natijani qaytaradi)",
        request=QuizAnswerRequestSerializer,
        responses=QuizAnswerSerializer,
    )
    def post(self, request, pk):
        body = QuizAnswerRequestSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        answer, state = quiz.answer_quiz(request.user, pk, **body.validated_data)
        data = {
            "correct": answer.correct,
            "correct_option_id": answer.correct_option_id,
            "xp": answer.xp,
            "session": state,
        }
        return Response(QuizAnswerSerializer(data, context={"request": request}).data)


class XpView(APIView):
    permission_classes = [IsLearner]

    @extend_schema(operation_id="me_xp", tags=TAGS, responses=XpSerializer)
    def get(self, request):
        return Response({"xp": quiz.total_xp(request.user)})
