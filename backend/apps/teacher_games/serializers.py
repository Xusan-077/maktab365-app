from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from apps.content.admin_serializers import StoredPathField
from apps.content.storage import covers_storage
from apps.games.models import Difficulty, option_set_errors

from . import services
from .models import (
    GAMES_PER_TEACHER_MAX,
    MIN_QUESTIONS,
    OPTION_TEXT_MAX,
    QUESTION_TEXT_MAX,
    QUESTIONS_MAX,
    TITLE_MAX,
    TeacherGame,
    TeacherGameOption,
    TeacherGameQuestion,
)


class TeacherGameOptionSerializer(serializers.ModelSerializer):
    # Mavjud variantni yangilash uchun `id` (yangisida yo'q).
    id = serializers.UUIDField(required=False)
    text = serializers.CharField(max_length=OPTION_TEXT_MAX, trim_whitespace=True)

    class Meta:
        model = TeacherGameOption
        fields = ["id", "text", "is_correct"]


class TeacherGameQuestionSerializer(serializers.ModelSerializer):
    id = serializers.UUIDField(required=False)
    text = serializers.CharField(max_length=QUESTION_TEXT_MAX, trim_whitespace=True)
    image = StoredPathField("images", storage=covers_storage, required=False, allow_null=True)
    image_url = serializers.FileField(source="image", use_url=True, read_only=True, allow_null=True)
    difficulty = serializers.ChoiceField(choices=Difficulty.choices, default=Difficulty.MEDIUM)
    options = TeacherGameOptionSerializer(many=True)

    class Meta:
        model = TeacherGameQuestion
        fields = ["id", "text", "image", "image_url", "difficulty", "options"]

    def to_representation(self, question):
        data = super().to_representation(question)
        if not question.image:
            data["image_url"] = None
            data["image"] = ""
        return data

    def validate_options(self, value):
        if errors := option_set_errors(value):
            raise serializers.ValidationError(errors)
        return value


class TeacherGameListSerializer(serializers.ModelSerializer):
    question_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = TeacherGame
        fields = ["id", "title", "question_count", "created_at", "updated_at"]
        read_only_fields = fields


class TeacherGameSerializer(serializers.ModelSerializer):
    """To'liq o'yin (faqat egasi): savollar variantlari `is_correct` bilan, nested yoziladi."""

    title = serializers.CharField(max_length=TITLE_MAX, trim_whitespace=True)
    questions = TeacherGameQuestionSerializer(many=True)

    class Meta:
        model = TeacherGame
        fields = ["id", "title", "questions", "created_at", "updated_at"]
        read_only_fields = ["id", "created_at", "updated_at"]

    def validate_questions(self, value):
        if len(value) > QUESTIONS_MAX:
            raise serializers.ValidationError("questions_too_many")
        return value

    def validate(self, attrs):
        request = self.context["request"]
        questions = attrs.get("questions")
        if questions is None and self.instance is not None:
            questions = []
            count = self.instance.questions.count()
        else:
            count = len(questions or [])
        minimum = MIN_QUESTIONS
        if count < minimum:
            raise serializers.ValidationError(
                {"questions": [f"questions_min_{minimum}"]}, code="questions_min"
            )
        if self.instance is None and (
            services.own_games(request.user).count() >= GAMES_PER_TEACHER_MAX
        ):
            raise serializers.ValidationError({"title": ["games_limit"]})
        return attrs

    def create(self, validated_data):
        return services.save_game(self, self.context["request"].user)

    def update(self, game, validated_data):
        return services.save_game(self, self.context["request"].user)


# --- O'ynash (admin `GameQuestion` bilan bir xil shakl) ---


class TeacherGamePlayOptionSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    text = serializers.SerializerMethodField()

    @extend_schema_field({"type": "object", "properties": {"uz": {"type": "string"}}})
    def get_text(self, option):
        return {"uz": option.text}


class TeacherGamePlayQuestionSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    text = serializers.SerializerMethodField()
    image = serializers.SerializerMethodField()
    difficulty = serializers.ChoiceField(choices=Difficulty.choices)
    options = TeacherGamePlayOptionSerializer(source="shuffled_options", many=True)
    answer_token = serializers.SerializerMethodField()

    @extend_schema_field({"type": "object", "properties": {"uz": {"type": "string"}}})
    def get_text(self, question):
        return {"uz": question.text}

    @extend_schema_field(serializers.CharField(allow_null=True))
    def get_image(self, question):
        if not question.image:
            return None
        url = question.image.url
        request = self.context.get("request")
        return request.build_absolute_uri(url) if request and url.startswith("/") else url

    def get_answer_token(self, question) -> str:
        return services.answer_token(question)


class TeacherGamePlaySerializer(serializers.Serializer):
    game = TeacherGameListSerializer()
    questions = TeacherGamePlayQuestionSerializer(many=True)


class TeacherGameCheckRequestSerializer(serializers.Serializer):
    answer_token = serializers.CharField(max_length=600)
    option_id = serializers.UUIDField()


class TeacherGameCheckResultSerializer(serializers.Serializer):
    correct = serializers.BooleanField()
    correct_option_id = serializers.UUIDField()


class TeacherGameUploadRequestSerializer(serializers.Serializer):
    file = serializers.FileField()


class TeacherGameUploadResultSerializer(serializers.Serializer):
    path = serializers.CharField()
    url = serializers.CharField()
