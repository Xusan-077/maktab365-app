from rest_framework import serializers

from apps.content.serializers import LocalizedField
from apps.games.serializers import QuestionPublicSerializer


class MistakeTopicSerializer(serializers.Serializer):
    chapter_id = serializers.UUIDField()
    title = serializers.CharField()
    grade = serializers.IntegerField()
    count = serializers.IntegerField()


class MistakeSubjectSerializer(serializers.Serializer):
    slug = serializers.CharField()
    title = LocalizedField()
    count = serializers.IntegerField()
    topics = MistakeTopicSerializer(many=True)


class MistakeSummarySerializer(serializers.Serializer):
    total = serializers.IntegerField()
    subjects = MistakeSubjectSerializer(many=True)


class MistakePracticeQuerySerializer(serializers.Serializer):
    subject = serializers.SlugField(required=False, help_text="Fan slug'i")
    chapter_id = serializers.UUIDField(required=False, help_text="Mavzu (mundarija bo'limi)")


class MistakePracticeSerializer(serializers.Serializer):
    questions = QuestionPublicSerializer(many=True)


class MistakeAnswerSerializer(serializers.Serializer):
    correct = serializers.BooleanField()
    correct_option_id = serializers.UUIDField()
    xp = serializers.IntegerField()
    total_xp = serializers.IntegerField()
    remaining = serializers.IntegerField(help_text="Ro'yxatda qolgan savollar")
