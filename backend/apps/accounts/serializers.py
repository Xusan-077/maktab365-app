from datetime import datetime

from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from apps.games.serializers import GameSessionSerializer
from apps.learning.serializers import (
    GoalSerializer,
    PdfBookmarkSerializer,
    PdfProgressSerializer,
)
from apps.presentations.serializers import PresentationProgressSerializer
from apps.schools.models import SCHOOL_NUMBER_MAX, District, School
from apps.schools.serializers import ProfileDistrictSerializer, SchoolSerializer

from . import services
from .models import ClassLetter, Locale, Profile, Role, User
from .telegram_login import normalize_phone

MAX_LIST = 30
ONBOARDING_ROLES = [Role.STUDENT, Role.TEACHER]


class IdListField(serializers.ListField):
    """Fan id'lari (slug) ro'yxati: dublikatsiz, cheklangan uzunlikda."""

    def __init__(self, **kwargs):
        kwargs.setdefault("child", serializers.CharField(max_length=64))
        kwargs.setdefault("max_length", MAX_LIST)
        super().__init__(**kwargs)

    def to_internal_value(self, data):
        return services.normalize_ids(super().to_internal_value(data))


class GradeListField(serializers.ListField):
    def __init__(self, **kwargs):
        kwargs.setdefault("child", serializers.IntegerField(min_value=1, max_value=11))
        kwargs.setdefault("max_length", 11)
        super().__init__(**kwargs)

    def to_internal_value(self, data):
        return sorted(services.normalize_ids(super().to_internal_value(data)))


class ProfileSerializer(serializers.ModelSerializer):
    # JSONField'lar sxemada `unknown` bo'lmasligi uchun aniq tip bilan e'lon qilinadi.
    subjects = serializers.ListField(child=serializers.CharField(), read_only=True)
    grades = serializers.ListField(child=serializers.IntegerField(), read_only=True)
    district = ProfileDistrictSerializer(read_only=True, allow_null=True)
    school = SchoolSerializer(read_only=True, allow_null=True)
    class_letter = serializers.ChoiceField(
        choices=ClassLetter.choices, allow_blank=True, read_only=True
    )
    school_locked_until = serializers.SerializerMethodField()
    needs_school = serializers.SerializerMethodField(
        help_text="Maktab ma'lumotini to'ldirish kerak"
    )

    def get_school_locked_until(self, profile) -> datetime | None:
        return services.school_locked_until(profile)

    def get_needs_school(self, profile) -> bool:
        return services.needs_school(profile.user, profile)

    class Meta:
        model = Profile
        fields = [
            "display_name",
            "avatar_url",
            "locale",
            "grade",
            "subjects",
            "grades",
            "district",
            "school",
            "school_number",
            "class_letter",
            "school_locked_until",
            "needs_school",
            "onboarded_at",
            "phone",
            "contact_phone",
            "contact_email",
        ]
        read_only_fields = fields


class MeSerializer(serializers.ModelSerializer):
    is_main_admin = serializers.BooleanField(read_only=True)
    email_verified = serializers.SerializerMethodField()
    profile = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            "id",
            "email",
            "email_verified",
            "role",
            "is_main_admin",
            "date_joined",
            "profile",
        ]
        read_only_fields = fields

    def get_email_verified(self, user) -> bool:
        return user.email_verified_at is not None

    @extend_schema_field(ProfileSerializer)
    def get_profile(self, user) -> dict:
        return ProfileSerializer(services.get_profile(user)).data


class ProfileUpdateSerializer(serializers.Serializer):
    display_name = serializers.CharField(max_length=60, required=False)
    locale = serializers.ChoiceField(choices=Locale.choices, required=False)
    grade = serializers.IntegerField(min_value=1, max_value=11, required=False, allow_null=True)
    subjects = IdListField(required=False)
    grades = GradeListField(required=False)
    contact_phone = serializers.CharField(
        max_length=32, required=False, allow_blank=True, help_text="Bo'sh — olib tashlash"
    )
    contact_email = serializers.EmailField(
        max_length=254, required=False, allow_blank=True, help_text="Bo'sh — olib tashlash"
    )

    def validate_contact_phone(self, value: str) -> str:
        if not value.strip():
            return ""
        phone = normalize_phone(value)
        if phone is None:
            raise serializers.ValidationError("invalid_phone")
        return phone

    def validate_contact_email(self, value: str) -> str:
        return value.strip().lower()


class OnboardingSerializer(serializers.Serializer):
    role = serializers.ChoiceField(choices=ONBOARDING_ROLES)
    display_name = serializers.CharField(max_length=60)
    locale = serializers.ChoiceField(choices=Locale.choices, required=False)
    grade = serializers.IntegerField(min_value=1, max_value=11, required=False)
    subjects = IdListField(required=False)
    grades = GradeListField(required=False)
    district = serializers.PrimaryKeyRelatedField(queryset=District.objects.all())
    school_id = serializers.PrimaryKeyRelatedField(
        queryset=School.objects.all(), source="school", required=False, allow_null=True
    )
    school_number = serializers.IntegerField(
        min_value=1,
        max_value=SCHOOL_NUMBER_MAX,
        required=False,
        allow_null=True,
        help_text="Maktab ro'yxatda bo'lmasa",
    )
    class_letter = serializers.ChoiceField(choices=ClassLetter.choices, required=False)

    def _resolve_school(self, attrs):
        """Ro'yxatdagi maktab yoki (yo'q bo'lsa) raqam."""
        school, number = attrs.get("school"), attrs.get("school_number")
        if school and school.district_id != attrs["district"].pk:
            raise serializers.ValidationError({"school_id": ["school_not_in_district"]})
        if not school:
            if not number:
                raise serializers.ValidationError({"school_id": ["school_required"]})
            school = School.objects.filter(district=attrs["district"], number=number).first()
        attrs["school"], attrs["school_number"] = school, None if school else number

    def validate(self, attrs):
        self._resolve_school(attrs)
        if attrs["role"] == Role.STUDENT:
            for field in ("grade", "class_letter"):
                if field not in attrs:
                    raise serializers.ValidationError({field: "This field is required."})
            if len(attrs["display_name"].split()) < 2:
                raise serializers.ValidationError({"display_name": ["full_name_required"]})
        else:
            for field in ("subjects", "grades"):
                if not attrs.get(field):
                    raise serializers.ValidationError({field: "This field is required."})
        return attrs


class RoleSerializer(serializers.Serializer):
    role = serializers.ChoiceField(choices=Role.choices)


class ExportIdentitySerializer(serializers.Serializer):
    provider = serializers.CharField()
    provider_uid = serializers.CharField()
    email = serializers.CharField(allow_blank=True)
    verified = serializers.BooleanField()
    created_at = serializers.DateTimeField()


class ExportEventSerializer(serializers.Serializer):
    type = serializers.CharField()
    ip = serializers.CharField(allow_null=True)
    user_agent = serializers.CharField(allow_blank=True)
    meta = serializers.DictField()
    created_at = serializers.DateTimeField()


class ExportUserSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    email = serializers.EmailField(allow_null=True)
    email_verified_at = serializers.DateTimeField(allow_null=True)
    role = serializers.CharField()
    date_joined = serializers.DateTimeField()
    last_login = serializers.DateTimeField(allow_null=True)


class ExportLearningSerializer(serializers.Serializer):
    pdf_progress = PdfProgressSerializer(many=True)
    pdf_bookmarks = PdfBookmarkSerializer(many=True)
    goals = GoalSerializer(many=True)
    presentation_progress = PresentationProgressSerializer(many=True)


class ExportGamesSerializer(serializers.Serializer):
    sessions = GameSessionSerializer(many=True)


class ExportSerializer(serializers.Serializer):
    exported_at = serializers.DateTimeField()
    user = ExportUserSerializer()
    profile = ProfileSerializer()
    identities = ExportIdentitySerializer(many=True)
    auth_events = ExportEventSerializer(many=True)
    learning = ExportLearningSerializer()
    games = ExportGamesSerializer()
