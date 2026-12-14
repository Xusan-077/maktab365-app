from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from apps.games.serializers import QuestionPublicSerializer

from .models import QuizStatus
from .services.quiz import shuffled_options, total_xp


class QuizStartRequestSerializer(serializers.Serializer):
    chapter_id = serializers.UUIDField()


class QuizSessionSerializer(serializers.Serializer):
    """`QuizState` → sessiya holati. `question` faqat faol sessiyada; to'g'ri javobsiz."""

    id = serializers.UUIDField(source="session.pk")
    chapter_id = serializers.UUIDField(source="session.chapter_id")
    status = serializers.ChoiceField(source="session.status", choices=QuizStatus.choices)
    lives = serializers.IntegerField(source="session.lives")
    stars = serializers.IntegerField(source="session.stars")
    xp_earned = serializers.IntegerField(source="session.xp_earned")
    total = serializers.SerializerMethodField()
    answers = serializers.SerializerMethodField(help_text="Javoblar tartibida: to'g'rimi")
    question = serializers.SerializerMethodField()
    total_xp = serializers.SerializerMethodField(help_text="Barcha fanlardan umumiy XP")

    def get_total(self, state) -> int:
        return len(state.answers) + len(state.pending)

    @extend_schema_field(serializers.ListField(child=serializers.BooleanField()))
    def get_answers(self, state):
        return [answer.correct for answer in state.answers]

    @extend_schema_field(QuestionPublicSerializer(allow_null=True))
    def get_question(self, state):
        if state.session.status != QuizStatus.ACTIVE or not state.pending:
            return None
        question = state.pending[0]
        question.shuffled_options = shuffled_options(state.session, question)
        return QuestionPublicSerializer(question, context=self.context).data

    def get_total_xp(self, state) -> int:
        return total_xp(state.session.user)


class QuizAnswerRequestSerializer(serializers.Serializer):
    question_id = serializers.UUIDField()
    option_id = serializers.UUIDField()


class QuizAnswerSerializer(serializers.Serializer):
    correct = serializers.BooleanField()
    correct_option_id = serializers.UUIDField()
    xp = serializers.IntegerField()
    session = QuizSessionSerializer()


class XpSerializer(serializers.Serializer):
    xp = serializers.IntegerField()
