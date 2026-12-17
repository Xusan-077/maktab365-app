"""Telegram Mini App orqali kirish.

Telegram shaxsi (`initData`, imzosi `providers/telegram_webapp.py` da) mavjud `Identity(provider=
telegram)` bo'yicha akkauntga olib boradi — alohida `telegram_id` ustuni yo'q. Rol faqat bazadan.

- Ulangan: sessiya. Ulanmagan: `needs_link` — foydalanuvchi mavjud akkauntga ulaydi (brauzerdan
  olingan bir martalik kod yoki email+parol) yoki yangi akkaunt ochadi.
- `panel`: `site` (o'quvchi/ustoz; xodim admin domeniga yo'naltiriladi), `admin` (faqat Telegrami
  bog'langan xodim, yangi akkaunt ochilmaydi), `any` (bitta domenli muhit).
"""

import hashlib
import secrets

from django.conf import settings
from django.core.cache import cache
from rest_framework.exceptions import APIException

from . import social_services
from .admin_user_services import STAFF_ROLES
from .models import Identity, Provider, User
from .providers import ProviderIdentity

PANELS = ("site", "admin", "any")
# 0/O, 1/I chalkashmasin.
CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
CODE_LENGTH = 8


class StaffUsesAdminPanel(APIException):
    status_code = 403
    default_code = "staff_use_admin_panel"
    default_detail = "Staff accounts sign in on the admin panel."


class LinkCodeInvalid(APIException):
    status_code = 400
    default_code = "link_code_invalid"
    default_detail = "The link code is invalid or has expired."


def _code_key(code: str) -> str:
    return f"auth:tglink:{hashlib.sha256(code.encode()).hexdigest()}"


def normalize_code(raw: str) -> str:
    return "".join(ch for ch in raw.upper() if ch.isalnum())


def create_link_code(user: User) -> tuple[str, int]:
    """Kirgan foydalanuvchi uchun bir martalik kod (keshda faqat xesh); `(kod, soniya)`."""
    ttl = settings.TELEGRAM_LINK_CODE_TTL_SECONDS
    code = "".join(secrets.choice(CODE_ALPHABET) for _ in range(CODE_LENGTH))
    cache.set(_code_key(code), str(user.pk), timeout=ttl)
    return code, ttl


def consume_link_code(raw: str) -> User:
    code = normalize_code(raw)
    key = _code_key(code)
    user_id = cache.get(key)
    # O'chirishni faqat bitta so'rov yutadi: kod ikkinchi marta ishlamaydi.
    if user_id is None or not cache.delete(key):
        raise LinkCodeInvalid()
    user = User.objects.filter(pk=user_id, is_active=True).first()
    if user is None:
        raise LinkCodeInvalid()
    return user


def _linked_user(identity: ProviderIdentity) -> User | None:
    found = (
        Identity.objects.select_related("user")
        .filter(provider=Provider.TELEGRAM, provider_uid=identity.uid)
        .first()
    )
    return found.user if found and found.user.deleted_at is None else None


def is_linked(identity: ProviderIdentity) -> bool:
    return _linked_user(identity) is not None


def check_panel(user: User | None, panel: str) -> None:
    """Xodim o'quvchi/ustoz domenida sessiya olmaydi (sessiya cookie'si domenga bog'liq)."""
    if user is None:
        return
    if panel == "site" and user.role in STAFF_ROLES:
        raise StaffUsesAdminPanel()
    if panel == "admin" and user.role not in STAFF_ROLES:
        raise social_services.NotStaff()


def sign_in(
    identity: ProviderIdentity, *, panel: str, locale: str | None, request
) -> tuple[User, bool]:
    """Kirish; Telegram ulanmagan bo'lsa yangi akkaunt ochadi (faqat `site`/`any`, `signup`dan)."""
    if panel == "admin":
        return social_services.sign_in_staff(identity, request=request), False
    check_panel(_linked_user(identity), panel)
    return social_services.sign_in(identity, locale=locale, request=request)
