"""Telegram Mini App: `auth/telegram/webapp/{,signup/,link/}` va `me/telegram-link-code/`.

Mantiq `telegram_webapp.py` da; imzo tekshiruvi — `providers/telegram_webapp.py`.
"""

from drf_spectacular.utils import extend_schema
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.throttling import AuthEmailThrottle, AuthRateThrottle, TelegramWebAppThrottle

from . import auth_services, social_services, telegram_webapp
from .auth_serializers import (
    TelegramLinkCodeSerializer,
    TelegramWebAppAuthSerializer,
    TelegramWebAppLinkSerializer,
    TelegramWebAppSerializer,
)
from .auth_views import PublicAuthView, session_response, validated
from .providers.telegram_webapp import TelegramWebAppProvider

provider = TelegramWebAppProvider()


def _identity(data: dict):
    return provider.verify({"init_data": data["init_data"]})


class TelegramWebAppView(PublicAuthView):
    throttle_classes = [TelegramWebAppThrottle]

    @extend_schema(
        operation_id="auth_telegram_webapp",
        summary="Mini App initData bilan kirish (ulanmagan bo'lsa needs_link)",
        request=TelegramWebAppSerializer,
        responses=TelegramWebAppAuthSerializer,
        tags=["auth"],
    )
    def post(self, request):
        data = validated(TelegramWebAppSerializer, request)
        identity = _identity(data)
        # Admin domenida ulanmagan Telegram kirmaydi (NotStaff; sabab oshkor etilmaydi).
        if data["panel"] != "admin" and not telegram_webapp.is_linked(identity):
            return Response({"needs_link": True})
        user, is_new = telegram_webapp.sign_in(
            identity, panel=data["panel"], locale=data.get("locale"), request=request
        )
        response = session_response(user, is_new=is_new)
        response.data["needs_link"] = False
        return response


class TelegramWebAppSignupView(PublicAuthView):
    throttle_classes = [TelegramWebAppThrottle]

    @extend_schema(
        operation_id="auth_telegram_webapp_signup",
        summary="Mini App: Telegram bilan yangi akkaunt ochish",
        request=TelegramWebAppSerializer,
        responses=TelegramWebAppAuthSerializer,
        tags=["auth"],
    )
    def post(self, request):
        data = validated(TelegramWebAppSerializer, request)
        user, is_new = telegram_webapp.sign_in(
            _identity(data), panel=data["panel"], locale=data.get("locale"), request=request
        )
        response = session_response(user, is_new=is_new)
        response.data["needs_link"] = False
        return response


class TelegramWebAppLinkView(PublicAuthView):
    throttle_classes = [AuthRateThrottle, AuthEmailThrottle]

    @extend_schema(
        operation_id="auth_telegram_webapp_link",
        summary="Mini App: Telegram'ni mavjud akkauntga ulash (bir martalik kod yoki email+parol)",
        request=TelegramWebAppLinkSerializer,
        responses=TelegramWebAppAuthSerializer,
        tags=["auth"],
    )
    def post(self, request):
        data = validated(TelegramWebAppLinkSerializer, request)
        identity = _identity(data)
        if "code" in data:
            user = telegram_webapp.consume_link_code(data["code"])
        else:
            user = auth_services.authenticate_password(data["email"], data["password"], request)
        # Avval ulanadi: xodim o'quvchi domenida 403 `staff_use_admin_panel` oladi, lekin Telegrami
        # bog'langan bo'ladi va admin domenidagi kirish ishlaydi.
        social_services.link_identity(user, identity, request)
        telegram_webapp.check_panel(user, data["panel"])
        response = session_response(user, is_new=False)
        response.data["needs_link"] = False
        return response


class TelegramLinkCodeView(APIView):
    permission_classes = [IsAuthenticated]
    throttle_classes = [AuthRateThrottle]

    @extend_schema(
        operation_id="me_telegram_link_code",
        summary="Mini App'ni shu akkauntga ulash uchun bir martalik kod (5 daqiqa)",
        request=None,
        responses=TelegramLinkCodeSerializer,
        tags=["me"],
    )
    def post(self, request):
        code, expires_in = telegram_webapp.create_link_code(request.user)
        return Response({"code": code, "expires_in": expires_in})
