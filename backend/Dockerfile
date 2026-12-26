FROM python:3.12-slim AS base

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy \
    PATH="/app/.venv/bin:$PATH" \
    SOFFICE_BIN=soffice

# LibreOffice (PPTX → PDF, `apps/presentations/pptx_convert.py`; so'rov ichida, worker'siz) va
# shablonlar uchun shriftlar. Ro'yxat `apps/presentations/pptx_rules.SERVER_FONTS` bilan mos bo'lsin.
# Kodga bog'liq bo'lmagan qatlam: kod o'zgarganda qayta yig'ilmaydi (kesh).
RUN apt-get update \
    && apt-get install -y --no-install-recommends \
        libreoffice-impress-nogui \
        fonts-dejavu-core fonts-liberation2 fonts-crosextra-carlito fonts-crosextra-caladea \
        fonts-open-sans fonts-roboto-unhinted fonts-lato fonts-montserrat \
        fonts-inter \
    && rm -rf /var/lib/apt/lists/*

# Taqdimot sarlavhalari shrifti (`deck/style.py` DEFAULT_HEADING_FONT): Debian'da paketi yo'q —
# Google Fonts repozitoriyasidan qat'iy commit va sha256 bilan (OFL litsenziyasi yonida).
ARG PLAYFAIR_URL=https://raw.githubusercontent.com/google/fonts/1e1aa08e994ff7db50116e86ccc7b52a4e4ae5b8/ofl/playfairdisplay
ARG PLAYFAIR_SHA256=c40f2293766a503bc70cce9e512ef844a4ccb7cbcde792fe2ea31d191917d8d6
RUN python -c "import hashlib, os, urllib.request as u; \
d = '/usr/share/fonts/truetype/playfair-display'; os.makedirs(d, exist_ok=True); \
data = u.urlopen('${PLAYFAIR_URL}/PlayfairDisplay%5Bwght%5D.ttf').read(); \
assert hashlib.sha256(data).hexdigest() == '${PLAYFAIR_SHA256}', 'playfair checksum'; \
open(d + '/PlayfairDisplay.ttf', 'wb').write(data); \
open(d + '/OFL.txt', 'wb').write(u.urlopen('${PLAYFAIR_URL}/OFL.txt').read())" \
    && fc-cache -f

COPY --from=ghcr.io/astral-sh/uv:0.13 /uv /usr/local/bin/uv

WORKDIR /app

COPY pyproject.toml uv.lock ./
# Prod image'ga test va lint paketlari kirmaydi; docker-compose `UV_SYNC_ARGS=` bilan ularni ham o'rnatadi.
ARG UV_SYNC_ARGS=--no-dev
RUN uv sync --frozen --no-install-project ${UV_SYNC_ARGS}

COPY . .

# Django `/admin/` statik fayllari image ichiga yig'iladi (WhiteNoise beradi). Build vaqtida haqiqiy
# sirlar kerak emas: faqat settings import bo'lishi uchun soxta qiymatlar.
RUN SECRET_KEY=build-only DATABASE_URL=sqlite:////tmp/build.db DJANGO_SETTINGS_MODULE=config.settings.prod     python manage.py collectstatic --noinput

EXPOSE 8000

# Prod (Railway): gunicorn. Dev'da docker-compose `command` bilan runserver ishlatiladi.
# Celery worker (lokal compose) shu image'ni `celery -A config worker -l info` bilan ishga tushiradi.
CMD ["sh", "-c", "exec gunicorn config.wsgi:application --bind 0.0.0.0:${PORT:-8000} --workers ${WEB_CONCURRENCY:-2} --timeout ${GUNICORN_TIMEOUT:-180} --access-logfile -"]
