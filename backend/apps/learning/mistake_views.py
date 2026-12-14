import random

from drf_spectacular.utils import extend_schema
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.permissions import IsLearner

from .mistake_serializers import (
    MistakeAnswerSerializer,
    MistakePracticeQuerySerializer,
    MistakePracticeSerializer,
    MistakeSummarySerializer,
)
from .quiz_serializers import QuizAnswerRequestSerializer
from .services import mistakes

TAGS = ["learning"]
NO_STORE = "private, no-store"


class MistakeSummaryView(APIView):
    permission_classes = [IsLearner]

    @extend_schema(operation_id="me_mistakes", tags=TAGS, responses=MistakeSummarySerializer)
    def get(self, request):
        return Response(MistakeSummarySerializer(mistakes.summary(request.user)).data)


class MistakePracticeView(APIView):
    permission_classes = [IsLearner]

    @extend_schema(
        operation_id="me_mistakes_practice",
        tags=TAGS,
        summary="Xatolar ustida ishlash: ko'pi bilan 10 savol (to'g'ri javobsiz)",
        parameters=[MistakePracticeQuerySerializer],
        responses=MistakePracticeSerializer,
    )
    def get(self, request):
        query = MistakePracticeQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        questions = mistakes.practice_questions(request.user, **query.validated_data)
        for question in questions:
            question.shuffled_options = list(question.options.all())
            random.shuffle(question.shuffled_options)
        data = MistakePracticeSerializer({"questions": questions}, context={"request": request})
        response = Response(data.data)
        response["Cache-Control"] = NO_STORE
        return response


class MistakeAnswerView(APIView):
    permission_classes = [IsLearner]

    @extend_schema(
        operation_id="me_mistakes_answer",
        tags=TAGS,
        request=QuizAnswerRequestSerializer,
        responses=MistakeAnswerSerializer,
    )
    def post(self, request):
        body = QuizAnswerRequestSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        return Response(
            MistakeAnswerSerializer(mistakes.answer(request.user, **body.validated_data)).data
        )
