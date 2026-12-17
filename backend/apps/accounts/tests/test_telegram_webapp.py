import hashlib
import hmac
import json
import time
from urllib.parse import urlencode

import pytest
from django.core.cache import cache
from rest_framework.test import APIClient

from apps.accounts import telegram_login
from apps.accounts.models import Identity, Provider, Role, User

pytestmark = pytest.mark.django_db

TOKEN = "123456:TEST-BOT-TOKEN"
WEBAPP = "/api/v1/auth/telegram/webapp/"


def init_data(user_id=777, *, age=0, token=TOKEN, tamper=False, extra=None):
    """initData'ni Telegram hujjatidagi algoritm bo'yicha mustaqil yig'adi (ishlab chiqarish
    kodiga tayanmaydi): kalit = HMAC_SHA256(key="WebAppData", msg=token)."""
    fields = {
        "auth_date": str(int(time.time()) - age),
        "query_id": "AAH-test",
        "user": json.dumps({"id": user_id, "first_name": "Vali", "username": "vali"}),
        "signature": "abc_sig",
        **(extra or {}),
    }
    check = "\n".join(f"{key}={fields[key]}" for key in sorted(fields))
    secret = hmac.new(b"WebAppData", token.encode(), hashlib.sha256).digest()
    digest = hmac.new(secret, check.encode(), hashlib.sha256).hexdigest()
    if tamper:
        fields["query_id"] = "AAH-evil"
    return urlencode({**fields, "hash": digest})


@pytest.fixture(autouse=True)
def _settings(settings):
    cache.clear()
    settings.TELEGRAM_BOT_TOKEN = TOKEN
    settings.TELEGRAM_WEBAPP_AUTH_MAX_AGE_SECONDS = 3600
    settings.MINI_APP_URL = "https://darslik365.uz/tg"
    yield
    cache.clear()


@pytest.fixture
def api():
    return APIClient()


def post(api, path, data, **extra):
    return api.post(path, data, format="json", **extra)


def linked(role=Role.STUDENT, uid="777", email=None):
    user = User.objects.create_user(email=email or f"{role}@example.uz", role=role)
    Identity.objects.create(user=user, provider=Provider.TELEGRAM, provider_uid=uid)
    return user


class TestVerification:
    def test_valid_signature_logs_in_linked_user(self, api):
        user = linked()
        response = post(api, WEBAPP, {"init_data": init_data()})
        assert response.status_code == 200
        body = response.json()
        assert body["needs_link"] is False
        assert body["user"]["id"] == str(user.pk)
        assert body["access"] and body["refresh"]

    def test_forged_hash_rejected(self, api):
        linked()
        response = post(api, WEBAPP, {"init_data": init_data(tamper=True)})
        assert response.status_code == 401
        assert response.json()["code"] == "provider_auth_invalid"

    def test_wrong_bot_token_rejected(self, api):
        linked()
        response = post(api, WEBAPP, {"init_data": init_data(token="999:OTHER")})
        assert response.status_code == 401

    def test_login_widget_key_is_not_accepted(self, api):
        """Login Widget kaliti (SHA256(token)) bilan imzolangan qator Mini App'da yaroqsiz."""
        linked()
        raw = init_data()
        fields = dict(pair.split("=", 1) for pair in raw.split("&"))
        assert fields["hash"]
        from urllib.parse import parse_qsl

        parsed = dict(parse_qsl(raw))
        parsed.pop("hash")
        check = "\n".join(f"{key}={parsed[key]}" for key in sorted(parsed))
        wrong = hmac.new(hashlib.sha256(TOKEN.encode()).digest(), check.encode(), hashlib.sha256)
        response = post(
            api, WEBAPP, {"init_data": urlencode({**parsed, "hash": wrong.hexdigest()})}
        )
        assert response.status_code == 401

    def test_expired_auth_date_rejected(self, api):
        linked()
        response = post(api, WEBAPP, {"init_data": init_data(age=7200)})
        assert response.status_code == 401
        assert response.json()["code"] == "provider_auth_expired"

    def test_same_init_data_can_be_reused_within_window(self, api):
        linked()
        raw = init_data()
        assert post(api, WEBAPP, {"init_data": raw}).status_code == 200
        assert post(api, WEBAPP, {"init_data": raw}).status_code == 200

    def test_not_configured(self, api, settings):
        settings.TELEGRAM_BOT_TOKEN = ""
        response = post(api, WEBAPP, {"init_data": init_data()})
        assert response.status_code == 503

    def test_garbage_rejected(self, api):
        assert post(api, WEBAPP, {"init_data": "hash=abc"}).status_code == 401
        assert post(api, WEBAPP, {"init_data": "a=1&a=2&hash=x"}).status_code == 401


class TestRoles:
    @pytest.mark.parametrize("role", [Role.STUDENT, Role.TEACHER])
    def test_learner_roles_come_from_database(self, api, role):
        linked(role)
        # Mijoz yuborgan `role` e'tiborga olinmaydi.
        response = post(api, WEBAPP, {"init_data": init_data(), "role": "admin"})
        assert response.json()["user"]["role"] == role

    def test_admin_signs_in_on_admin_panel(self, api):
        linked(Role.ADMIN)
        response = post(api, WEBAPP, {"init_data": init_data(), "panel": "admin"})
        assert response.status_code == 200
        assert response.json()["user"]["role"] == "admin"

    def test_staff_is_sent_to_admin_panel_from_site(self, api):
        linked(Role.ADMIN)
        response = post(api, WEBAPP, {"init_data": init_data(), "panel": "site"})
        assert response.status_code == 403
        assert response.json()["code"] == "staff_use_admin_panel"
        assert "access" not in response.json()

    def test_student_cannot_enter_admin_panel(self, api):
        linked(Role.STUDENT)
        response = post(api, WEBAPP, {"init_data": init_data(), "panel": "admin"})
        assert response.status_code == 403
        assert response.json()["code"] == "not_staff"

    def test_unlinked_telegram_cannot_enter_admin_panel(self, api):
        response = post(api, WEBAPP, {"init_data": init_data(), "panel": "admin"})
        assert response.status_code == 403
        assert Identity.objects.count() == 0

    def test_student_token_is_rejected_by_admin_api(self, api):
        linked(Role.STUDENT)
        access = post(api, WEBAPP, {"init_data": init_data()}).json()["access"]
        response = api.get("/api/v1/admin/users/", HTTP_AUTHORIZATION=f"Bearer {access}")
        assert response.status_code == 403


class TestNeedsLink:
    def test_unlinked_returns_needs_link_without_session(self, api):
        response = post(api, WEBAPP, {"init_data": init_data()})
        assert response.status_code == 200
        assert response.json() == {"needs_link": True}
        assert User.objects.count() == 0

    def test_signup_creates_account_and_next_login_is_direct(self, api):
        response = post(api, WEBAPP + "signup/", {"init_data": init_data()})
        assert response.status_code == 200
        assert response.json()["is_new"] is True
        assert Identity.objects.filter(provider=Provider.TELEGRAM, provider_uid="777").count() == 1
        again = post(api, WEBAPP, {"init_data": init_data()})
        assert again.json()["needs_link"] is False


class TestLink:
    def make_code(self, user):
        client = APIClient()
        client.force_authenticate(user)
        response = client.post("/api/v1/me/telegram-link-code/")
        assert response.status_code == 200
        return response.json()["code"]

    def test_link_by_one_time_code(self, api):
        user = User.objects.create_user(email="g@example.uz", role=Role.STUDENT)
        code = self.make_code(user)
        response = post(api, WEBAPP + "link/", {"init_data": init_data(), "code": code})
        assert response.status_code == 200
        assert response.json()["user"]["id"] == str(user.pk)
        assert user.identities.filter(provider=Provider.TELEGRAM, provider_uid="777").exists()
        # Kod bir martalik.
        again = post(api, WEBAPP + "link/", {"init_data": init_data(), "code": code})
        assert again.status_code == 400
        assert again.json()["code"] == "link_code_invalid"

    def test_code_is_case_and_dash_tolerant(self, api):
        user = User.objects.create_user(email="g@example.uz", role=Role.STUDENT)
        code = self.make_code(user)
        spaced = f"{code[:4].lower()}-{code[4:].lower()}"
        response = post(api, WEBAPP + "link/", {"init_data": init_data(), "code": spaced})
        assert response.status_code == 200

    def test_code_expires(self, api, settings):
        user = User.objects.create_user(email="g@example.uz", role=Role.STUDENT)
        code = self.make_code(user)
        cache.clear()
        response = post(api, WEBAPP + "link/", {"init_data": init_data(), "code": code})
        assert response.status_code == 400

    def test_link_by_password(self, api):
        user = User.objects.create_user(
            email="p@example.uz", password="S3cret-pass!", role=Role.TEACHER
        )
        response = post(
            api,
            WEBAPP + "link/",
            {"init_data": init_data(), "email": "p@example.uz", "password": "S3cret-pass!"},
        )
        assert response.status_code == 200
        assert response.json()["user"]["role"] == "teacher"
        assert user.identities.filter(provider=Provider.TELEGRAM).exists()

    def test_wrong_password_does_not_link(self, api):
        User.objects.create_user(email="p@example.uz", password="S3cret-pass!")
        response = post(
            api,
            WEBAPP + "link/",
            {"init_data": init_data(), "email": "p@example.uz", "password": "nope-nope-1"},
        )
        assert response.status_code == 401
        assert Identity.objects.count() == 0

    def test_requires_exactly_one_method(self, api):
        response = post(api, WEBAPP + "link/", {"init_data": init_data()})
        assert response.status_code == 400

    def test_one_telegram_one_account(self, api):
        linked(uid="777", email="first@example.uz")
        other = User.objects.create_user(email="second@example.uz", role=Role.STUDENT)
        code = self.make_code(other)
        response = post(api, WEBAPP + "link/", {"init_data": init_data(), "code": code})
        assert response.status_code == 409
        assert Identity.objects.filter(provider_uid="777").count() == 1

    def test_staff_link_from_site_still_links_but_gets_no_session(self, api):
        admin = User.objects.create_user(email="a@example.uz", role=Role.ADMIN)
        code = self.make_code(admin)
        response = post(api, WEBAPP + "link/", {"init_data": init_data(), "code": code})
        assert response.status_code == 403
        assert admin.identities.filter(provider=Provider.TELEGRAM).exists()

    def test_link_code_requires_login(self, api):
        assert api.post("/api/v1/me/telegram-link-code/").status_code in (401, 403)

    def test_unlink_via_identities_endpoint(self, api):
        user = User.objects.create_user(email="u@example.uz", password="S3cret-pass!")
        Identity.objects.create(user=user, provider=Provider.GOOGLE, provider_uid="g-1")
        code = self.make_code(user)
        post(api, WEBAPP + "link/", {"init_data": init_data(), "code": code})
        identity = user.identities.get(provider=Provider.TELEGRAM)
        client = APIClient()
        client.force_authenticate(user)
        assert client.delete(f"/api/v1/me/identities/{identity.pk}/").status_code == 204
        assert post(api, WEBAPP, {"init_data": init_data()}).json() == {"needs_link": True}


class TestRateLimit:
    def test_webapp_endpoint_is_throttled(self, api, settings):
        from rest_framework.settings import api_settings

        rates = dict(api_settings.DEFAULT_THROTTLE_RATES, telegram_webapp="2/min")
        settings.REST_FRAMEWORK = {**settings.REST_FRAMEWORK, "DEFAULT_THROTTLE_RATES": rates}
        statuses = [post(api, WEBAPP, {"init_data": init_data()}).status_code for _ in range(4)]
        assert statuses[-1] == 429

    def test_link_endpoint_stays_on_strict_auth_throttle(self, api, settings):
        from rest_framework.settings import api_settings

        rates = dict(api_settings.DEFAULT_THROTTLE_RATES, auth="2/min")
        settings.REST_FRAMEWORK = {**settings.REST_FRAMEWORK, "DEFAULT_THROTTLE_RATES": rates}
        body = {"init_data": init_data(), "code": "AAAAAAAA"}
        statuses = [post(api, WEBAPP + "link/", body).status_code for _ in range(4)]
        assert statuses[-1] == 429


class TestBot:
    def start_update(self):
        return {
            "message": {
                "chat": {"id": 5, "type": "private"},
                "from": {"id": 5, "is_bot": False, "first_name": "Vali"},
                "text": "/start",
            }
        }

    def test_bare_start_sends_web_app_button(self):
        reply = telegram_login.handle_update(self.start_update())
        button = reply["reply_markup"]["inline_keyboard"][0][0]
        assert button["web_app"] == {"url": "https://darslik365.uz/tg"}

    def test_bare_start_without_mini_app_url_keeps_hint(self, settings):
        settings.MINI_APP_URL = ""
        reply = telegram_login.handle_update(self.start_update())
        assert reply["text"] == telegram_login.HINT_TEXT
        assert "reply_markup" not in reply
