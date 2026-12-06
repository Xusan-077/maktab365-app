#!/bin/sh
# Railway pre-deploy: yangi versiya trafik olishdan oldin ishlaydi. Har qanday xato (set -e) deploy'ni
# to'xtatadi — eski versiya ishlashda davom etadi. Ikkalasi ham idempotent (qayta ishga tushirish xavfsiz).
set -eu

python manage.py migrate --noinput
python manage.py seed_subjects
# PDF taqdimotlar: rasmi hali tayyorlanmaganlarini Celery navbatiga qo'yadi (worker chizadi); xato deploy'ni to'xtatmaydi.
python manage.py render_presentation_pages || true
# Telegram bot webhook'i (saytda bot orqali kirish): har deploy'da qayta ulanadi; xato deploy'ni to'xtatmaydi.
python manage.py set_telegram_webhook --auto
