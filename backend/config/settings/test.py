import atexit
import os
import shutil
import tempfile
from pathlib import Path

import environ

# backend/.env avval o'qiladi (host portlari mashinaga qarab farq qiladi), keyin default'lar.
environ.Env.read_env(os.path.join(os.path.dirname(__file__), "..", "..", ".env"))
os.environ.setdefault("SECRET_KEY", "test-secret-key-not-for-production")
# Standart: docker-compose dagi postgres (`make test` uni o'zi ko'taradi). SQLite fallback yo'q.
os.environ.setdefault("DATABASE_URL", "postgres://maktab365:maktab365@localhost:5432/maktab365")

from .base import *  # noqa: E402, F403

DEBUG = False
LANGUAGE_CODE = "en"
ALLOWED_HOSTS = ["testserver", "localhost"]
ENABLE_API_DOCS = True

PASSWORD_HASHERS = ["django.contrib.auth.hashers.MD5PasswordHasher"]
CACHES = {"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}}
CELERY_TASK_ALWAYS_EAGER = True
# PPTX tayyorlash `on_commit` ichida sinxron (testlar natijani darrov tekshiradi).
PPTX_RENDER_IN_THREAD = False
SENTRY_DSN = ""
REST_FRAMEWORK = {  # noqa: F405
    **REST_FRAMEWORK,  # noqa: F405
    "DEFAULT_THROTTLE_RATES": {
        "anon": "1000/min",
        "user": "1000/min",
        "auth": "1000/min",
        "auth_email": "1000/min",
        "support": "1000/hour",
        "pdf_upload": "1000/hour",
        "file_url_ip": "1000/min",
        "file_url_user": "1000/min",
        "telegram_start": "1000/min",
        "telegram_status": "1000/min",
        "telegram_webapp": "1000/min",
    },
}
EMAIL_BACKEND = "django.core.mail.backends.locmem.EmailBackend"
FRONTEND_URL = "http://frontend.test"
SUPPORT_NOTIFY_EMAILS = ["staff@example.com"]

# Testlar haqiqiy obyekt saqlashga (S3/R2) hech qachon murojaat qilmaydi: `.env` da bucket
# (`AWS_STORAGE_BUCKET_NAME`, `COVERS_BUCKET_NAME`) bo'lsa ham fayllar vaqtinchalik lokal papkaga.
# S3 xatti-harakatini tekshiradigan testlar `settings.STORAGES` ni o'zi almashtiradi.
MEDIA_ROOT = Path(tempfile.mkdtemp(prefix="maktab365-test-media-"))
atexit.register(shutil.rmtree, MEDIA_ROOT, ignore_errors=True)
_LOCAL_STORAGE = {"BACKEND": "django.core.files.storage.FileSystemStorage"}
STORAGES = {**STORAGES, "default": _LOCAL_STORAGE, "covers": _LOCAL_STORAGE}  # noqa: F405
