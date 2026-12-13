#!/bin/sh
# Railway pre-deploy: yangi versiya trafik olishdan oldin ishlaydi. Har qanday xato (set -e) deploy'ni
# to'xtatadi — eski versiya ishlashda davom etadi. Ikkalasi ham idempotent (qayta ishga tushirish xavfsiz).
set -eu

python manage.py migrate --noinput
python manage.py seed_subjects
# HTML renderer temasi (fon rasmlari) hali yo'q shablonlar uchun — bir marta; xato deploy'ni to'xtatmaydi.
python manage.py template_themes --missing-only || true
# Muqovasi yo'q (`auto`) kitoblarga PDF 1-beti; tegadigan kitob qolmasa hech narsa qilmaydi.
python manage.py first_page_covers || true
# Telegram bot webhook'i (saytda bot orqali kirish): har deploy'da qayta ulanadi; xato deploy'ni to'xtatmaydi.
python manage.py set_telegram_webhook --auto
