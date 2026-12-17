"""Telegram Mini App `initData`: kalit = HMAC-SHA256("WebAppData", BOT_TOKEN).

Login Widget'dan (`telegram.py`) farqi: imzo kaliti boshqa va tekshiriladigan qator `hash` dan
tashqari barcha maydonlardan tuziladi. Bir martalik (replay) tekshiruv yo'q: initData butun
ishga tushirish davomida bir xil qoladi (sahifa yangilanishi); eskirishni `auth_date` cheklaydi.
"""

import hashlib
import hmac
import json
import time
from collections.abc import Mapping
from typing import Any
from urllib.parse import parse_qsl

from django.conf import settings

from ..models import Provider
from .base import (
    AuthProvider,
    ProviderAuthExpired,
    ProviderAuthInvalid,
    ProviderIdentity,
    ProviderNotConfigured,
)

CLOCK_SKEW_SECONDS = 30


def parse_init_data(raw: str) -> dict[str, str]:
    """Query string → maydonlar (URL-dekodlangan). Takroriy kalit — yaroqsiz."""
    pairs = parse_qsl(raw, keep_blank_values=True)
    fields = dict(pairs)
    if len(fields) != len(pairs):
        raise ProviderAuthInvalid()
    return fields


def compute_hash(fields: Mapping[str, str], bot_token: str) -> str:
    check_string = "\n".join(f"{key}={fields[key]}" for key in sorted(fields) if key != "hash")
    secret = hmac.new(b"WebAppData", bot_token.encode(), hashlib.sha256).digest()
    return hmac.new(secret, check_string.encode(), hashlib.sha256).hexdigest()


def _user(fields: Mapping[str, str]) -> Mapping[str, Any]:
    try:
        user = json.loads(fields["user"])
        user_id = user["id"]
    except (KeyError, ValueError, TypeError):
        raise ProviderAuthInvalid() from None
    if not isinstance(user_id, int) or isinstance(user_id, bool) or user_id < 1:
        raise ProviderAuthInvalid()
    return user


class TelegramWebAppProvider(AuthProvider):
    provider = Provider.TELEGRAM

    def verify(self, payload: Mapping[str, Any]) -> ProviderIdentity:
        bot_token = settings.TELEGRAM_BOT_TOKEN
        if not bot_token:
            raise ProviderNotConfigured()
        fields = parse_init_data(str(payload.get("init_data", "")))
        sent = fields.get("hash", "").lower()
        if not hmac.compare_digest(compute_hash(fields, bot_token), sent):
            raise ProviderAuthInvalid()
        try:
            age = time.time() - int(fields["auth_date"])
        except (KeyError, ValueError):
            raise ProviderAuthInvalid() from None
        if age > settings.TELEGRAM_WEBAPP_AUTH_MAX_AGE_SECONDS or age < -CLOCK_SKEW_SECONDS:
            raise ProviderAuthExpired()
        user = _user(fields)
        if user.get("is_bot"):
            raise ProviderAuthInvalid()
        name = " ".join(part for part in (user.get("first_name"), user.get("last_name")) if part)
        return ProviderIdentity(
            provider=self.provider,
            uid=str(user["id"]),
            display_name=name[:60],
            avatar_url=(user.get("photo_url") or "")[:500],
        )
