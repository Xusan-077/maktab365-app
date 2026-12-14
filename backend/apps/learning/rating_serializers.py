from rest_framework import serializers

from apps.accounts.models import ClassLetter
from apps.content.serializers import LocalizedField

from .services import rating

SCOPES = ("regions", "districts", "schools", "classes", "students")


class RatingQuerySerializer(serializers.Serializer):
    period = serializers.ChoiceField(choices=rating.PERIODS, default=rating.MONTH)
    region = serializers.IntegerField(required=False)
    district = serializers.IntegerField(required=False)
    school = serializers.UUIDField(required=False)
    grade = serializers.IntegerField(required=False, min_value=1, max_value=11)
    class_letter = serializers.ChoiceField(choices=ClassLetter.choices, required=False)

    def validate(self, attrs):
        if ("grade" in attrs) != ("class_letter" in attrs):
            raise serializers.ValidationError({"class_letter": ["grade_and_letter"]})
        return attrs


class RatingRowSerializer(serializers.Serializer):
    id = serializers.CharField(help_text="Keyingi bosqich kaliti; o'quvchida bo'sh")
    rank = serializers.IntegerField()
    score = serializers.IntegerField()
    is_mine = serializers.BooleanField()
    students = serializers.IntegerField(allow_null=True)
    name = LocalizedField(allow_null=True, help_text="Viloyat yoki tuman")
    number = serializers.IntegerField(allow_null=True, help_text="Maktab raqami")
    title = serializers.CharField(allow_blank=True, help_text="Maktab nomi yoki «Ism F.»")
    grade = serializers.IntegerField(allow_null=True)
    class_letter = serializers.CharField(allow_blank=True)
    total_xp = serializers.IntegerField(allow_null=True, help_text="Unvon nishoni uchun")


class RatingPlaceSerializer(serializers.Serializer):
    code = serializers.IntegerField()
    name = LocalizedField()


class RatingSchoolSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    number = serializers.IntegerField()
    name = serializers.CharField(allow_blank=True)


class RatingPathSerializer(serializers.Serializer):
    region = RatingPlaceSerializer(allow_null=True)
    district = RatingPlaceSerializer(allow_null=True)
    school = RatingSchoolSerializer(allow_null=True)


class RatingStandingSerializer(serializers.Serializer):
    rank = serializers.IntegerField()
    score = serializers.IntegerField()


class RatingMeSerializer(serializers.Serializer):
    region = serializers.IntegerField()
    district = serializers.IntegerField()
    school = serializers.UUIDField()
    grade = serializers.IntegerField(allow_null=True)
    class_letter = serializers.CharField(allow_blank=True)
    school_standing = RatingStandingSerializer(allow_null=True, help_text="Tumanda")
    class_standing = RatingStandingSerializer(allow_null=True, help_text="Maktabda")
    student_standing = RatingStandingSerializer(allow_null=True, help_text="Sinfda")


class RatingSerializer(serializers.Serializer):
    scope = serializers.ChoiceField(choices=SCOPES)
    period = serializers.ChoiceField(choices=rating.PERIODS)
    count = serializers.IntegerField()
    page = serializers.IntegerField()
    page_size = serializers.IntegerField()
    results = RatingRowSerializer(many=True)
    path = RatingPathSerializer()
    me = RatingMeSerializer(allow_null=True)
