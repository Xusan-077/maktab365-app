import pytest

from apps.content.toc_audit import (
    find_headings,
    leaf_pages,
    merge_appended,
    tail_report,
)

TREE = [
    {"id": "b1", "title": "I bob", "page": 3, "children": [
        {"id": "t1", "title": "1. A", "page": 4},
        {"id": "t2", "title": "2. B", "page": 9},
    ]},
    {"id": "b2", "title": "II bob", "page": 14, "children": [
        {"id": "t3", "title": "3. C", "page": 15},
        {"id": "t4", "title": "4. D", "page": 20},
    ]},
]  # fmt: skip


class TestTailReport:
    def test_leaf_pages_follow_document_order(self):
        assert leaf_pages(TREE) == [3, 4, 9, 14, 15, 20]

    def test_flags_toc_that_ends_far_before_book_end(self):
        # Mavzular ~5 bet; mundarija 20-betda tugaydi, kitob 60 bet — 40 bet "egasiz".
        report = tail_report(TREE, page_count=60)
        assert report.last_page == 20
        assert report.tail_pages == 40
        assert report.typical_gap == 5
        assert report.suspicious is True

    def test_short_back_matter_is_fine(self):
        # Oxirgi mavzudan keyin 1 mavzu uzunligi + 2 bet ilova — normal.
        assert tail_report(TREE, page_count=27).suspicious is False

    def test_empty_toc_on_large_book_is_suspicious(self):
        report = tail_report([], page_count=120)
        assert report.last_page == 0
        assert report.suspicious is True

    def test_unknown_page_count_is_never_suspicious(self):
        assert tail_report(TREE, page_count=0).suspicious is False

    def test_real_case_9_jahon_tarixi(self):
        # Mundarija 138-betda (25-mavzu) tugaydi, PDF 180 bet: 26–31-mavzular yo'q edi.
        tree = [
            {"id": "x", "title": "IV bob", "page": 114, "children": [
                {"id": str(p), "title": "m", "page": p} for p in (115, 120, 126, 131, 138)
            ]},
        ]  # fmt: skip
        report = tail_report(tree, page_count=180)
        assert report.tail_pages == 42
        assert report.suspicious is True


class TestFindHeadings:
    def test_finds_topics_and_chapters_with_pages(self):
        pages = {
            144: "9-sinf Jahon tarixi\nV BOB.\n1800–1870-YILLARDA OSIYO\nVA AFRIKA\n144",
            145: "9-sinf Jahon tarixi\n26-MAVZU. YAPONIYA VA KOREYA: MA'RIFATLI    Esga oling:",
            146: "Oddiy matn, mavzuga oid topshiriq va 1867-yilda bo'lgan voqea.",
            151: "27-MAVZU. XITOY QO`ZG`OLON VA URUSHLAR DAVRIDA",
        }
        found = find_headings(pages)
        assert [(h.page, h.kind, h.number) for h in found] == [
            (144, "chapter", "V"),
            (145, "topic", "26"),
            (151, "topic", "27"),
        ]
        assert found[1].text.startswith("26-MAVZU. YAPONIYA VA KOREYA")
        assert "Esga oling" not in found[1].text  # yon ustun kesiladi

    def test_pypdf_layout_without_spaces(self):
        # pypdf `layout` rejimi ba'zi shriftlarda so'zlar orasidagi bo'shliqni yo'qotadi.
        found = find_headings({144: "VBOB.\n1800–1870-YILLARDAOSIYO", 145: "26-MAVZU.YAPONIYAVA"})
        assert [(h.kind, h.number) for h in found] == [("chapter", "V"), ("topic", "26")]

    def test_printed_contents_page_is_ignored(self):
        # Kitob oxiridagi bosma "Mundarija": nuqtali qatorlar — sarlavha emas (9-sinf chizmachilik).
        page = "24-§. Shpilkali birikmani chizish  ........ 58\n27-§. Masalalar …… 68"
        assert find_headings({101: page}) == []

    def test_lowercase_bob_in_prose_is_ignored(self):
        assert find_headings({10: "Bu bob oxirida savollar bor."}) == []

    def test_paragraph_sign_headings(self):
        found = find_headings({30: "12-§. KVADRAT TENGLAMALAR"})
        assert [(h.kind, h.number) for h in found] == [("topic", "12")]


class TestMergeAppended:
    def test_keeps_every_existing_id_and_appends(self):
        merged = merge_appended(
            TREE,
            [{"title": "III bob", "page": 25, "children": [{"title": "5. E", "page": 26}]}],
        )
        assert [row.get("id") for row in merged] == ["b1", "b2", None]
        assert [c["id"] for c in merged[0]["children"]] == ["t1", "t2"]
        assert merged[2]["children"] == [{"title": "5. E", "page": 26}]
        # Serializer kutadigan shakl: ortiqcha (`slides`) maydonlarsiz
        assert set(merged[0]) == {"id", "title", "page", "children"}

    def test_rejects_new_rows_before_current_end(self):
        with pytest.raises(ValueError, match="chapter_page_order"):
            merge_appended(TREE, [{"title": "III bob", "page": 19}])

    def test_rejects_rows_with_ids(self):
        with pytest.raises(ValueError, match="new_rows_have_ids"):
            merge_appended(TREE, [{"id": "t1", "title": "x", "page": 30}])
