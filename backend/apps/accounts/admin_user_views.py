from django.db.models import F
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import (
    OpenApiParameter,
    extend_schema,
    extend_schema_field,
    extend_schema_view,
)
from rest_framework import mixins, serializers, status, viewsets
from rest_framework.response import Response

from apps.content.serializers import LocalizedField
from apps.core.permissions import IsRole

from . import admin_user_services as services
from .activity import last_active_subquery
from .auth_serializers import password_field
from .models import Role, User

TAG = ["admin"]


class UserAdminSchoolSerializer(serializers.Serializer):
    region = LocalizedField()
    district = LocalizedField()
    number = serializers.IntegerField(allow_null=True, help_text="Tasdiqlanmagan raqam ham")
    class_letter = serializers.CharField(allow_blank=True)


class UserAdminSerializer(serializers.ModelSerializer):
    display_name = serializers.SerializerMethodField()
    avatar_url = serializers.SerializerMethodField()
    phone = serializers.SerializerMethodField(help_text="Tasdiqlangan yoki o'zi yozgan raqam")
    grade = serializers.SerializerMethodField()
    school = serializers.SerializerMethodField()
    last_active_at = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            "id",
            "email",
            "display_name",
            "avatar_url",
            "phone",
            "role",
            "grade",
            "school",
            "is_active",
            "is_env_admin",
            "date_joined",
            "last_active_at",
        ]
        read_only_fields = fields

    def get_display_name(self, user) -> str:
        profile = getattr(user, "profile", None)
        return profile.display_name if profile else ""

    def get_avatar_url(self, user) -> str:
        profile = getattr(user, "profile", None)
        return profile.avatar_url if profile else ""

    def get_phone(self, user) -> str:
        profile = getattr(user, "profile", None)
        return (profile.phone or profile.contact_phone) if profile else ""

    def get_grade(self, user) -> int | None:
        profile = getattr(user, "profile", None)
        return profile.grade if profile else None

    @extend_schema_field(UserAdminSchoolSerializer(allow_null=True))
    def get_school(self, user):
        profile = getattr(user, "profile", None)
        if profile is None or profile.district is None:
            return None
        return UserAdminSchoolSerializer(
            {
                "region": profile.district.region.name,
                "district": profile.district.name,
                "number": profile.school.number if profile.school else profile.school_number,
                "class_letter": profile.class_letter,
            }
        ).data

    @extend_schema_field(serializers.DateTimeField(allow_null=True))
    def get_last_active_at(self, user):
        # Yangi yaratilgan foydalanuvchida annotatsiya yo'q — hali kirmagan.
        value = getattr(user, "last_active_at", None)
        return serializers.DateTimeField().to_representation(value) if value else None


class UserAdminCreatedSerializer(UserAdminSerializer):
    temporary_password = serializers.CharField(
        read_only=True,
        allow_null=True,
        help_text="Parol berilmasa yaratilgan vaqtinchalik parol (faqat shu javobda, bir marta).",
    )

    class Meta(UserAdminSerializer.Meta):
        fields = [*UserAdminSerializer.Meta.fields, "temporary_password"]
        read_only_fields = fields


class UserAdminCreateSerializer(serializers.Serializer):
    email = serializers.EmailField(max_length=254)
    display_name = serializers.CharField(max_length=60, required=False, allow_blank=True)
    password = password_field(required=False, allow_blank=True)
    role = serializers.ChoiceField(choices=Role.choices)


class UserAdminUpdateSerializer(serializers.Serializer):
    display_name = serializers.CharField(max_length=60, required=False, allow_blank=True)
    role = serializers.ChoiceField(choices=Role.choices, required=False)
    is_active = serializers.BooleanField(required=False)


@extend_schema_view(
    list=extend_schema(
        operation_id="admin_users_list",
        tags=TAG,
        parameters=[
            OpenApiParameter("role", str, enum=list(Role.values)),
            OpenApiParameter("status", str, enum=["active", "blocked"]),
            OpenApiParameter("school", OpenApiTypes.UUID, description="Maktab id"),
        ],
    ),
    create=extend_schema(
        operation_id="admin_users_create",
        tags=TAG,
        request=UserAdminCreateSerializer,
        responses={201: UserAdminCreatedSerializer},
    ),
    partial_update=extend_schema(
        operation_id="admin_users_update",
        tags=TAG,
        request=UserAdminUpdateSerializer,
        responses=UserAdminSerializer,
    ),
    destroy=extend_schema(operation_id="admin_users_delete", tags=TAG),
)
class UserAdminViewSet(
    mixins.ListModelMixin,
    mixins.CreateModelMixin,
    mixins.UpdateModelMixin,
    mixins.DestroyModelMixin,
    viewsets.GenericViewSet,
):
    """Foydalanuvchilar boshqaruvi — faqat admin."""

    permission_classes = [IsRole(Role.ADMIN)]
    serializer_class = UserAdminSerializer
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]
    search_fields = [
        "email",
        "profile__display_name",
        "profile__phone",
        "profile__contact_phone",
    ]
    ordering_fields = ["date_joined", "email", "role", "last_active_at"]
    ordering = ["-date_joined"]

    def get_queryset(self):
        qs = User.objects.select_related("profile__district__region", "profile__school").annotate(
            last_active_at=last_active_subquery()
        )
        params = self.request.query_params
        if params.get("role") in Role.values:
            qs = qs.filter(role=params["role"])
        if params.get("status") == "active":
            qs = qs.filter(is_active=True)
        elif params.get("status") == "blocked":
            qs = qs.filter(is_active=False)
        if school := params.get("school"):
            qs = qs.filter(profile__school=serializers.UUIDField().run_validation(school))
        return qs

    def filter_queryset(self, queryset):
        queryset = super().filter_queryset(queryset)
        # Hech kirmaganlar (`null`) ikkala yo'nalishda ham oxirida.
        ordering = self.request.query_params.get("ordering")
        last_active = F("last_active_at")
        if ordering == "last_active_at":
            return queryset.order_by(last_active.asc(nulls_last=True), "-date_joined")
        if ordering == "-last_active_at":
            return queryset.order_by(last_active.desc(nulls_last=True), "-date_joined")
        return queryset

    def create(self, request, *args, **kwargs):
        body = UserAdminCreateSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        user, generated = services.create_user(request.user, request=request, **body.validated_data)
        user.temporary_password = generated
        return Response(UserAdminCreatedSerializer(user).data, status=status.HTTP_201_CREATED)

    def partial_update(self, request, *args, **kwargs):
        body = UserAdminUpdateSerializer(data=request.data, partial=True)
        body.is_valid(raise_exception=True)
        user = services.update_user(
            request.user, self.get_object(), request=request, **body.validated_data
        )
        return Response(UserAdminSerializer(user).data)

    def destroy(self, request, *args, **kwargs):
        services.delete_user(request.user, self.get_object(), request=request)
        return Response(status=status.HTTP_204_NO_CONTENT)
