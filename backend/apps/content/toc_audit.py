"""Mundarija to'liqligini tekshirish (sof funksiyalar; DB va saqlashga tegmaydi).

Muammo (2026-12-01, 9-sinf Jahon tarixi): mundarija 138-betdagi 25-mavzuda tugagan, PDF esa 180
bet — 144-betdan V bob va 26–31-mavzular boshlanadi. O'qish oynasi joriy bo'limni "oxirgi boshlangan
bo'lim" deb hisoblaydi, shuning uchun 144-betdan keyin ham 25-mavzu ko'rinardi.

- `tail_report` — mundarija oxiridan kitob oxirigacha "egasiz" betlar odatiy mavzu uzunligidan
  ancha ko'pmi (PDF'ni o'qimasdan, tez evristika).
- `find_headings` — PDF matnidan "26-MAVZU.", "12-§.", "V BOB." sarlavhalarini topadi (dalil).
- `merge_appended` — mavjud bo'limlarni `id` lari bilan saqlab, oxiriga yangi qatorlar qo'shadi
  (`replace_chapters` ro'yxatda yo'q bo'limni o'chiradi — o'yin savollari ham ketadi).
"""

import re
import statistics
from dataclasses import dataclass

# Kitob oxiridagi ilova/nashr ma'lumotlari uchun ruxsat etilgan qo'shimcha betlar.
BACK_MATTER_ALLOWANCE = 6
# Mundarija bo'sh bo'lsa ham shubhali emas deb hisoblanadigan kichik kitob.
SMALL_BOOK_PAGES = 12
DEFAULT_GAP = 5


@dataclass(frozen=True)
class TailReport:
    last_page: int
    page_count: int
    tail_pages: int
    typical_gap: int
    suspicious: bool


def leaf_pages(tree: list[dict]) -> list[int]:
    """Hujjat tartibidagi barcha qatorlar (bob, uning bo'limlari, keyingi bob…) bet raqamlari."""
    return [row["page"] for item in tree for row in (item, *item.get("children", []))]


def tail_report(tree: list[dict], page_count: int) -> TailReport:
    """Mundarija kitob oxirigacha yetadimi.

    Shubhali: oxirgi bo'limdan keyingi betlar soni `2 × odatiy mavzu uzunligi + ilova` dan ko'p.
    Odatiy uzunlik — qo'shni qatorlar orasidagi musbat farqlar medianasi.
    """
    pages = leaf_pages(tree)
    last = max(pages, default=0)
    gaps = [b - a for a, b in zip(pages, pages[1:], strict=False) if b > a]
    typical = round(statistics.median(gaps)) if gaps else DEFAULT_GAP
    tail = max(page_count - last, 0)
    if page_count <= 0:
        suspicious = False
    elif not pages:
        suspicious = page_count > SMALL_BOOK_PAGES
    else:
        suspicious = tail > 2 * typical + BACK_MATTER_ALLOWANCE
    return TailReport(last, page_count, tail, typical, suspicious)


@dataclass(frozen=True)
class Heading:
    page: int
    kind: str  # "chapter" | "topic"
    number: str
    text: str


_TOPIC = re.compile(r"^\s*(\d{1,3})\s*[-–]\s*(?:MAVZU|mavzu|Mavzu)\b\.?|^\s*(\d{1,3})\s*[-–]?\s*§")
# Bob faqat katta harf bilan ("V BOB."): matndagi "bu bob oxirida" kabi so'zlar sarlavha emas.
# pypdf `layout` ba'zan bo'shliqni yo'qotadi ("VBOB."), shuning uchun bo'shliq ixtiyoriy.
_CHAPTER = re.compile(r"^\s*([IVXL]{1,6})\s*BOB\b")
# `pdftotext -layout`/pypdf yon ustunni bir necha bo'shliq bilan ajratadi.
_COLUMN_GAP = re.compile(r"\s{3,}")
# Bosma "Mundarija" sahifasidagi nuqtali qator ("24-§. … ........ 58") — sarlavha emas.
_DOT_LEADER = re.compile(r"\.{4,}|…{2,}")


def find_headings(pages: dict[int, str]) -> list[Heading]:
    """Betlar matnidan bob va mavzu sarlavhalari (bet bo'yicha tartibda).

    Qator boshida (yoki yon ustundan keyin) "N-MAVZU", "N-§" yoki "<rim> BOB" bo'lsa — sarlavha.
    """
    found: list[Heading] = []
    for page in sorted(pages):
        for raw in pages[page].splitlines():
            if _DOT_LEADER.search(raw):
                continue
            for cell in _COLUMN_GAP.split(raw):
                cell = cell.strip()
                if not cell:
                    continue
                if match := _TOPIC.match(cell):
                    number = match.group(1) or match.group(2)
                    found.append(Heading(page, "topic", number, cell))
                    break
                if match := _CHAPTER.match(cell):
                    found.append(Heading(page, "chapter", match.group(1), cell))
                    break
    return found


def _clean(row: dict, *, keep_id: bool) -> dict:
    out = {"title": row["title"], "page": row["page"]}
    if keep_id:
        out = {"id": row["id"], **out}
    return out


def merge_appended(tree: list[dict], new_rows: list[dict]) -> list[dict]:
    """Mavjud daraxt (`id` lari bilan) + oxiriga yangi qatorlar — `replace_chapters` uchun.

    Yangi qatorlarda `id` bo'lmasligi va ular joriy oxirgi betdan oldin boshlanmasligi kerak.
    """
    if any("id" in row or any("id" in c for c in row.get("children", [])) for row in new_rows):
        raise ValueError("new_rows_have_ids")
    last = max(leaf_pages(tree), default=0)
    first_new = min(leaf_pages(new_rows), default=last)
    if first_new < last:
        raise ValueError("chapter_page_order")
    merged = [
        {
            **_clean(item, keep_id=True),
            "children": [_clean(c, keep_id=True) for c in item.get("children", [])],
        }
        for item in tree
    ]
    merged += [
        {
            **_clean(item, keep_id=False),
            "children": [_clean(c, keep_id=False) for c in item.get("children", [])],
        }
        for item in new_rows
    ]
    return merged
