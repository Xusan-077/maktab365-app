import json
from io import StringIO

import pytest
from django.core.management import CommandError, call_command

from apps.content.models import PdfBook, PdfBookChapter
from apps.games.models import GameTopic, Question

from .test_pdf_books import BASE, algebra, create_book, local_storage, upload  # noqa: F401
from .test_pdf_toc import admin  # noqa: F401

pytestmark = pytest.mark.django_db

PAGES = 40
TOC = [
    {"title": "I bob", "page": 3, "children": [
        {"title": "1. A", "page": 4}, {"title": "2. B", "page": 8},
    ]},
]  # fmt: skip
NEW = [{"title": "II bob", "page": 12, "children": [{"title": "3. C", "page": 13}]}]


@pytest.fixture
def book(admin, algebra):  # noqa: F811
    """40 betli kitob, mundarija 8-betda tugaydi (dum 32 bet — shubhali)."""
    created = create_book(admin)
    assert upload(admin, created["id"], data=_pdf(PAGES)).status_code == 200
    resp = admin.patch(f"{BASE}/{created['id']}/", {"chapters": TOC}, "json")
    assert resp.status_code == 200, resp.json()
    return PdfBook.objects.get(pk=created["id"])


def _pdf(pages: int) -> bytes:
    from .test_pdf_books import make_pdf

    return make_pdf(pages=pages)


def _rows_file(tmp_path, rows) -> str:
    path = tmp_path / "rows.json"
    path.write_text(json.dumps(rows, ensure_ascii=False), encoding="utf-8")
    return str(path)


def _ids(book) -> set[str]:
    return {str(pk) for pk in PdfBookChapter.objects.filter(book=book).values_list("pk", flat=True)}


class TestExtendToc:
    def test_dry_run_writes_nothing(self, book, tmp_path):
        before = _ids(book)
        out = StringIO()
        call_command("extend_toc", book=book.slug, rows=_rows_file(tmp_path, NEW), stdout=out)
        assert _ids(book) == before
        assert "dry-run" in out.getvalue()

    def test_apply_appends_and_keeps_ids_and_game_questions(self, book, tmp_path):
        topic_chapter = PdfBookChapter.objects.get(book=book, title="2. B")
        topic = GameTopic.for_chapter(topic_chapter)
        Question.objects.create(topic=topic, text={"uz": "Savol?"}, difficulty="easy")
        before = _ids(book)

        call_command(
            "extend_toc", book=str(book.pk), rows=_rows_file(tmp_path, NEW), apply=True,
            stdout=StringIO(),
        )  # fmt: skip

        after = _ids(book)
        assert before <= after and len(after) == len(before) + 2
        tree = PdfBook.objects.get(pk=book.pk).chapter_tree
        assert [row["title"] for row in tree] == ["I bob", "II bob"]
        assert [c["title"] for c in tree[1]["children"]] == ["3. C"]
        assert Question.objects.filter(topic__pk=topic_chapter.pk).count() == 1

    def test_rejects_rows_out_of_order(self, book, tmp_path):
        rows = [{"title": "II bob", "page": 5}]
        with pytest.raises(CommandError, match="chapter_page_order"):
            call_command("extend_toc", book=book.slug, rows=_rows_file(tmp_path, rows), apply=True)

    def test_rejects_page_beyond_book(self, book, tmp_path):
        rows = [{"title": "II bob", "page": PAGES + 1}]
        with pytest.raises(CommandError, match="chapter_page_exceeds"):
            call_command("extend_toc", book=book.slug, rows=_rows_file(tmp_path, rows), apply=True)


class TestAuditToc:
    def test_reports_book_whose_toc_ends_early(self, book):
        out = StringIO()
        with pytest.raises(SystemExit) as exit_info:
            call_command("audit_toc", all=True, json=True, stdout=out)
        assert exit_info.value.code == 1
        rows = [json.loads(line) for line in out.getvalue().splitlines() if line.startswith("{")]
        assert rows == [
            {
                "id": str(book.pk),
                "slug": book.slug,
                "status": book.status,
                "page_count": PAGES,
                "toc_last_page": 8,
                "tail_pages": 32,
                "typical_gap": 2,  # 3→4→8: farqlar 1 va 4, median 2.5
                "suspicious": True,
            }
        ]

    def test_complete_toc_is_not_reported(self, book, tmp_path):
        tail = [{"title": "II bob", "page": 12, "children": [
            {"title": f"{n}. X", "page": 4 * n + 4} for n in range(3, 9)
        ]}]  # fmt: skip
        call_command(
            "extend_toc", book=book.slug, rows=_rows_file(tmp_path, tail), apply=True,
            stdout=StringIO(),
        )  # fmt: skip
        out = StringIO()
        call_command("audit_toc", all=True, json=True, stdout=out)  # SystemExit yo'q
        assert '"suspicious": true' not in out.getvalue()

    def test_published_only_by_default(self, book):
        out = StringIO()
        call_command("audit_toc", stdout=out)  # qoralama — ko'rilmaydi
        assert "Shubhali kitoblar: 0" in out.getvalue()
