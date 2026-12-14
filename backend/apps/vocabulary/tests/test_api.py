import io
from datetime import timedelta

import pytest
from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.utils import timezone
from openpyxl import Workbook, load_workbook

from apps.accounts.models import AuditLog
from apps.games.tests.conftest import client_as
from apps.vocabulary.models import VocabularyWord

pytestmark = pytest.mark.django_db

ADMIN = "/api/v1/admin/vocabulary/"
ROUND = "/api/v1/vocabulary/round/"


@pytest.fixture(autouse=True)
def _clear_cache():
    cache.clear()


def make(word, language="en", level="A1", translation="tarjima", **over):
    return VocabularyWord.objects.create(
        word=word, language=language, level=level, translation=translation, **over
    )


def csv_file(text, name="words.csv", encoding="utf-8"):
    return SimpleUploadedFile(name, text.encode(encoding), content_type="text/csv")


def upload(client, file, **data):
    return client.post(
        f"{ADMIN}import/", {"file": file, "language": "en", **data}, format="multipart"
    )


@pytest.mark.parametrize(
    ("role", "expected"),
    [(None, 401), ("student", 403), ("teacher", 403), ("editor", 200), ("admin", 200)],
)
def test_permission_matrix(role, expected):
    client = client_as(role)
    for path in ["", "stats/", "export/", "sample/"]:
        assert client.get(f"{ADMIN}{path}").status_code == expected


def test_delete_only_admin():
    editor, admin = client_as("editor"), client_as("admin")
    first, second = make("apple"), make("pear")
    assert editor.delete(f"{ADMIN}{first.pk}/").status_code == 403
    body = {"ids": [str(second.pk)], "action": "delete"}
    assert editor.post(f"{ADMIN}bulk/", body, format="json").status_code == 403
    assert admin.delete(f"{ADMIN}{first.pk}/").status_code == 204
    assert admin.post(f"{ADMIN}bulk/", body, format="json").json() == {"affected": 1}
    assert not VocabularyWord.objects.exists()


def test_create_update_and_duplicate():
    editor = client_as("editor")
    payload = {"language": "ru", "word": " Ёлка ", "translation": "archa", "level": "A1"}
    created = editor.post(ADMIN, payload, format="json")
    assert created.status_code == 201, created.json()
    assert created.json()["word"] == "Ёлка"
    again = editor.post(ADMIN, {**payload, "word": "елка"}, format="json")
    assert again.json()["details"]["word"] == ["duplicate"]
    # Boshqa tilda shu yozuv — dublikat emas.
    assert editor.post(ADMIN, {**payload, "language": "en"}, format="json").status_code == 201
    patched = editor.patch(f"{ADMIN}{created.json()['id']}/", {"level": "B1"}, format="json")
    assert patched.json()["level"] == "B1"
    assert AuditLog.objects.filter(target_type="vocabulary_word").count() == 3


def test_list_filters_search_and_pagination():
    editor = client_as("editor")
    make("apple", translation="olma")
    make("яблоко", language="ru", translation="olma")
    make("table", level="B1", is_active=False)

    def words_for(**params):
        return [row["word"] for row in editor.get(ADMIN, params).json()["results"]]

    assert words_for(language="en", level="A1") == ["apple"]
    assert words_for(q="OLM") == ["apple", "яблоко"]
    assert words_for(active="false") == ["table"]
    page = editor.get(ADMIN, {"page_size": 2}).json()
    assert page["count"] == 3
    assert len(page["results"]) == 2


def test_bulk_level_and_active():
    editor = client_as("editor")
    ids = [str(make(word).pk) for word in ("apple", "pear")]
    editor.post(f"{ADMIN}bulk/", {"ids": ids, "action": "set_level", "level": "C1"}, format="json")
    editor.post(f"{ADMIN}bulk/", {"ids": ids, "action": "deactivate"}, format="json")
    assert set(VocabularyWord.objects.values_list("level", "is_active")) == {("C1", False)}


IMPORT = (
    "word;translation;level;part_of_speech;hint\n"
    "apple;olma;A1;noun;\n"
    "pear;nok;a2;;\n"
    "Pear;nok;A2;;\n"
    "plum;;A1;;\n"
    "kiwi;kivi;Z9;;\n"
)


def test_import_preview_then_skip_and_update():
    editor = client_as("editor")
    make("apple", translation="eski", hint="qoladi")

    preview = upload(editor, csv_file(IMPORT)).json()
    counts = [preview[key] for key in ("total", "new", "duplicate", "invalid")]
    assert counts == [5, 1, 2, 2]
    assert preview["row_errors"] == [
        {"line": 5, "word": "plum", "errors": ["translation_required"]},
        {"line": 6, "word": "kiwi", "errors": ["level_invalid"]},
    ]
    assert VocabularyWord.objects.count() == 1

    done = upload(editor, csv_file(IMPORT), dry_run="false").json()
    assert (done["created"], done["updated"]) == (1, 0)
    assert VocabularyWord.objects.get(word_key="apple").translation == "eski"

    done = upload(editor, csv_file(IMPORT), dry_run="false", on_duplicate="update").json()
    assert (done["created"], done["updated"]) == (0, 2)
    apple = VocabularyWord.objects.get(word_key="apple")
    assert (apple.translation, apple.hint) == ("olma", "qoladi")


def test_import_xlsx_and_cp1251_without_header():
    editor = client_as("editor")
    book = Workbook()
    book.active.append(["word", "translation", "level"])
    book.active.append(["apple", "olma", "A1"])
    buffer = io.BytesIO()
    book.save(buffer)
    file = SimpleUploadedFile("w.xlsx", buffer.getvalue())
    assert upload(editor, file, dry_run="false").json()["created"] == 1

    file = csv_file("кот,mushuk,A1\n", encoding="cp1251")
    response = upload(editor, file, language="ru", dry_run="false")
    assert response.json()["created"] == 1


@pytest.mark.parametrize(
    ("content", "code"),
    [
        ("word,translation\napple,olma\n", "missing_columns"),
        ("word,translation,level\n", "empty"),
        ("PK\x03\x04broken", "invalid_file"),
    ],
)
def test_import_bad_files(content, code):
    response = upload(client_as("editor"), csv_file(content))
    assert response.status_code == 400
    assert response.json()["details"]["file"] == [code]


def test_export_csv_and_xlsx_escape_formulas():
    editor = client_as("editor")
    make("apple", hint="=1+1")
    text = editor.get(f"{ADMIN}export/", {"kind": "csv"}).content.decode("utf-8-sig")
    assert "'=1+1" in text
    book = load_workbook(io.BytesIO(editor.get(f"{ADMIN}export/", {"kind": "xlsx"}).content))
    cell = book.active["E2"]
    assert (cell.value, cell.data_type) == ("=1+1", "s")


def test_stats_and_summary():
    make("apple")
    make("pear", is_active=False)
    assert client_as("editor").get(f"{ADMIN}stats/").json() == [
        {"language": "en", "level": "A1", "total": 2, "active": 1}
    ]
    assert client_as("teacher", email="t1@example.com").get(
        "/api/v1/vocabulary/summary/"
    ).json() == [{"language": "en", "level": "A1", "total": 1, "active": 1, "sets": 1}]


def test_seed_and_round():
    call_command("seed_vocabulary", stdout=io.StringIO())
    call_command("seed_vocabulary", stdout=io.StringIO())
    assert VocabularyWord.objects.count() == 120
    teacher = client_as("teacher")

    for language in ("en", "ru"):
        for mode in ("scramble", "missing"):
            response = teacher.get(
                ROUND,
                {"language": language, "levels": "A1,A2,C2", "mode": mode, "count": 30},
            )
            assert response.status_code == 200, response.json()
            items = response.json()["items"]
            assert len(items) == 30
            assert len({item["id"] for item in items}) == 30
            for item in items:
                assert item["accepted"][0] == item["word"]
                assert len(item["pattern"]) == len(item["word"])
                if item["mode"] == "scramble":
                    letters = [char for char in item["word"] if char.isalpha()]
                    assert item["tiles"] != letters
                    assert sorted(item["tiles"]) == sorted(letters)
                else:
                    assert None in item["pattern"]
                    assert len(item["options"]) == 4


def test_round_ignores_inactive_and_returns_what_exists():
    make("apple")
    make("pear", is_active=False)
    items = (
        client_as("teacher", email="t3@example.com")
        .get(ROUND, {"language": "en", "levels": "A1"})
        .json()["items"]
    )
    assert [item["word"] for item in items] == ["apple"]


@pytest.mark.parametrize(
    "params",
    [{"levels": "A1"}, {"language": "en", "levels": "Z1"}, {"language": "en", "levels": ""}],
)
def test_round_validation(params):
    assert client_as("teacher", email="t3@example.com").get(ROUND, params).status_code == 400


SETS = "/api/v1/vocabulary/sets/"


def make_many(count, language="en", level="A1"):
    """So'zlar qo'shilgan tartibi aniq bo'lishi uchun `created_at` qo'lda (Windows soati qo'pol)."""
    start = timezone.now() - timedelta(days=1)
    rows = []
    for n in range(count):
        row = make(f"word{chr(97 + n // 26)}{chr(97 + n % 26)}", language, level)
        VocabularyWord.objects.filter(pk=row.pk).update(created_at=start + timedelta(seconds=n))
        rows.append(row)
    return rows


def test_sets_list_and_detail_keep_creation_order():
    created = make_many(31)
    make("hidden", is_active=False)
    make("other", level="A2")
    client = client_as("teacher")
    query = "?language=en&level=A1"
    assert client.get(f"{SETS}{query}").json() == [
        {"number": 1, "start": 1, "end": 30, "count": 30},
        {"number": 2, "start": 31, "end": 31, "count": 1},
    ]
    second = client.get(f"{SETS}2/{query}").json()
    assert [row["word"] for row in second["words"]] == [created[30].word]
    first = client.get(f"{SETS}1/{query}").json()
    assert [row["word"] for row in first["words"]] == [row.word for row in created[:30]]
    assert client.get(f"{SETS}3/{query}").status_code == 404
    assert client.get(f"{SETS}0/{query}").status_code == 404
    assert client.get(f"{SETS}?language=ru&level=A1").json() == []
    assert client.get(f"{SETS}?language=en").status_code == 400


def test_round_by_sets():
    created = make_many(65)
    client = client_as("teacher")
    base = f"{ROUND}?language=en&levels=A1"
    one = client.get(f"{base}&sets=3").json()["items"]
    assert {row["word"] for row in one} == {row.word for row in created[60:]}
    two = client.get(f"{base}&sets=1,2&mode=mixed").json()["items"]
    assert len(two) == 60
    assert {row["word"] for row in two} == {row.word for row in created[:60]}
    assert {row["mode"] for row in two} == {"scramble", "missing"}
    assert client.get(f"{base}&sets=9").json()["items"] == []
    for bad in ["sets=1,2,3", "sets=0", "sets=x"]:
        assert client.get(f"{base}&{bad}").status_code == 400
    assert client.get(f"{ROUND}?language=en&levels=A1,A2&sets=1").status_code == 400


def test_summary_counts_sets():
    make_many(31)
    assert client_as("teacher", email="t2@example.com").get(
        "/api/v1/vocabulary/summary/"
    ).json() == [{"language": "en", "level": "A1", "total": 31, "active": 31, "sets": 2}]
