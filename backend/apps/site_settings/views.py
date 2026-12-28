from drf_spectacular.utils import extend_schema
from rest_framework.permissions import SAFE_METHODS, BasePermission
from rest_framework.response import Response
from rest_framework.views import APIView

from . import services
from .models import SiteSettings
from .serializers import SiteSettingsSerializer


class ReadOnlyOrMainAdmin(BasePermission):
    """O'qish hammaga, yozish faqat asosiy adminga (`User.is_main_admin`)."""

    def has_permission(self, request, view):
        if request.method in SAFE_METHODS:
            return True
        user = request.user
        return bool(user and user.is_authenticated and user.is_main_admin)


class SiteSettingsView(APIView):
    permission_classes = [ReadOnlyOrMainAdmin]

    @extend_schema(
        operation_id="site_settings_retrieve",
        summary="Sayt sozlamalari: tanlangan va hozirgi mavsum",
        responses=SiteSettingsSerializer,
        tags=["site-settings"],
    )
    def get(self, request):
        return Response(SiteSettingsSerializer(SiteSettings.load()).data)

    @extend_schema(
        operation_id="site_settings_update",
        summary="Sayt sozlamalarini o'zgartirish (faqat asosiy admin)",
        request=SiteSettingsSerializer,
        responses=SiteSettingsSerializer,
        tags=["site-settings"],
    )
    def patch(self, request):
        serializer = SiteSettingsSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        site = services.update_settings(request.user, serializer.validated_data, request)
        return Response(SiteSettingsSerializer(site).data)
