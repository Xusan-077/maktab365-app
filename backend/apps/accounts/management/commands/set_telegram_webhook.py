import os
import re

import requests
from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

WEBHOOK_PATH = "/api/v1/auth/telegram/webhook/"
SECRET_PATTERN = re.compile(r"^[A-Za-z0-9_-]{1,256}$")


class Command(BaseCommand):
    help = (
        "Telegram bot webhook'ini `<base_url>/api/v1/auth/telegram/webhook/` ga ulaydi "
        "(setWebhook + secret_token = TELEGRAM_WEBHOOK_SECRET). `--delete` — webhook'ni o'chiradi. "
        "`--auto` — deploy uchun: manzil `TELEGRAM_WEBHOOK_BASE_URL` yoki Railway "
        "`RAILWAY_PUBLIC_DOMAIN` dan; sozlanmagan bo'lsa yoki Telegram xato bersa deploy "
        "to'xtamaydi."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "base_url", nargs="?", help="Backend manzili, masalan https://api.example.uz"
        )
        parser.add_argument("--delete", action="store_true", help="deleteWebhook chaqiradi")
        parser.add_argument(
            "--auto",
            action="store_true",
            help="Deploy: manzil env'dan; xato deploy'ni to'xtatmaydi (faqat ogohlantirish)",
        )
        parser.add_argument(
            "--drop-pending",
            action="store_true",
            help="Telegram navbatida qolgan eski update'larni tashlab yuboradi",
        )

    def handle(self, *args, **options):
        if options["auto"]:
            self._auto(options)
            return
        token = settings.TELEGRAM_BOT_TOKEN
        if not token:
            raise CommandError("TELEGRAM_BOT_TOKEN bo'sh.")
        if options["delete"]:
            self._call(token, "deleteWebhook", {"drop_pending_updates": options["drop_pending"]})
            self.stdout.write(
                "Webhook o'chirildi. Diqqat: shu bot prod'da ishlatilsa, saytda Telegram orqali "
                "kirish keyingi deploy'gacha (yoki webhook qayta ulanmaguncha) ishlamaydi."
            )
            return

        secret = settings.TELEGRAM_WEBHOOK_SECRET
        if not SECRET_PATTERN.match(secret):
            raise CommandError(
                "TELEGRAM_WEBHOOK_SECRET bo'sh yoki yaroqsiz (A-Z a-z 0-9 _ -, 1..256)."
            )
        base_url = (options["base_url"] or "").rstrip("/")
        if not base_url.startswith("https://"):
            raise CommandError("base_url https:// bilan boshlanishi kerak (Telegram talabi).")
        url = f"{base_url}{WEBHOOK_PATH}"
        self._call(
            token,
            "setWebhook",
            {
                "url": url,
                "secret_token": secret,
                "allowed_updates": ["message"],
                "drop_pending_updates": options["drop_pending"],
            },
        )
        self.stdout.write(f"Webhook ulandi: {url}")
        self._set_menu_button(token)

    def _set_menu_button(self, token: str) -> None:
        """Chat menu tugmasi Mini App'ni ochadi (`MINI_APP_URL` berilmasa tegilmaydi)."""
        mini_app_url = settings.MINI_APP_URL
        if not mini_app_url.startswith("https://"):
            self.stdout.write("Menu tugmasi: MINI_APP_URL (https) berilmagan, o'tkazib yuborildi.")
            return
        menu_button = {
            "type": "web_app",
            "text": "Darslik365",
            "web_app": {"url": mini_app_url},
        }
        self._call(token, "setChatMenuButton", {"menu_button": menu_button})
        self.stdout.write(f"Menu tugmasi ulandi: {mini_app_url}")

    def _auto(self, options) -> None:
        """Deploy (Railway predeploy): webhook har deploy'da qayta ulanadi — qo'lda o'chirilsa ham
        keyingi deploy tiklaydi. Sozlanmagan muhitda jim o'tadi, xato deploy'ni to'xtatmaydi."""
        domain = os.environ.get("RAILWAY_PUBLIC_DOMAIN", "").strip()
        base_url = settings.TELEGRAM_WEBHOOK_BASE_URL or (f"https://{domain}" if domain else "")
        if not (settings.TELEGRAM_BOT_TOKEN and settings.TELEGRAM_WEBHOOK_SECRET and base_url):
            self.stdout.write("Telegram webhook: sozlanmagan, o'tkazib yuborildi.")
            return
        try:
            self.handle(base_url=base_url, delete=False, auto=False, drop_pending=False)
        except CommandError as error:
            self.stderr.write(f"Telegram webhook ulanmadi (deploy davom etadi): {error}")

    def _call(self, token: str, method: str, payload: dict) -> None:
        try:
            response = requests.post(
                f"https://api.telegram.org/bot{token}/{method}", json=payload, timeout=15
            )
            body = response.json()
        except (requests.RequestException, ValueError) as error:
            raise CommandError(
                f"Telegram API'ga ulanib bo'lmadi: {error.__class__.__name__}"
            ) from None
        if not body.get("ok"):
            raise CommandError(f"Telegram {method} xatosi: {body.get('description', 'unknown')}")
