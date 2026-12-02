"""Mundarijasi kitob oxirigacha yetmagan PDF darsliklarni topadi.

Faqat o'qiydi, hech narsa yozmaydi.

python manage.py audit_toc                 # nashr qilinganlar, faqat shubhalilar
python manage.py audit_toc --all           # qoralamalar ham, hamma kitob qatori
python manage.py audit_toc --scan-pdf      # shubhalilarda PDF'dan yo'q sarlavhalar
python manage.py audit_toc --book 9-sinf-jahon-tarixi --scan-pdf

Chiqish kodi: shubhali kitob bo'lsa 1 (CI/cron uchun), aks holda 0.
"""

import json

from django.core.management.base import BaseCommand
from django.db.models import Q

from apps.content import pdf_storage as storage
from apps.content.models import PdfBook, PdfBookStatus
from apps.content.toc_audit import find_headings, tail_report


def _page_texts(key: str, first: int, last: int) -> dict[int, str]:
    """PDF'ning `first..last` (1 dan) betlari matni (pypdf; buzuq bet — bo'sh)."""
    from pypdf import PdfReader

    texts: dict[int, str] = {}
    with storage.opened(key) as handle:
        pages = PdfReader(handle, strict=False).pages
        for number in range(max(first, 1), min(last, len(pages)) + 1):
            try:
                texts[number] = pages[number - 1].extract_text(extraction_mode="layout") or ""
            except Exception:  # noqa: BLE001 — buzuq shrift/kontent: shu bet o'tkaziladi
                texts[number] = ""
    return texts


class Command(BaseCommand):
    help = "Mundarijasi erta tugagan PDF darsliklar (o'qish oynasi noto'g'ri mavzu ko'rsatadi)."

    def add_arguments(self, parser):
        parser.add_argument("--all", action="store_true", help="Qoralamalar va hamma qatorlar")
        parser.add_argument("--book", help="Bitta kitob: id yoki slug")
        parser.add_argument(
            "--scan-pdf",
            action="store_true",
            help="Mundarijadan keyingi betlarda sarlavha qidirish",
        )
        parser.add_argument("--json", action="store_true", help="Natija JSON qatorlar sifatida")

    def handle(self, *args, **options):
        books = (
            PdfBook.objects.exclude(file="").prefetch_related("chapters").order_by("grade", "slug")
        )
        if options["book"]:
            ref = options["book"]
            books = books.filter(Q(slug=ref) | Q(pk=ref) if _is_uuid(ref) else Q(slug=ref))
        elif not options["all"]:
            books = books.filter(status=PdfBookStatus.PUBLISHED)

        flagged = 0
        for book in books:
            report = tail_report(book.chapter_tree, book.page_count)
            if not report.suspicious and not (options["all"] or options["book"]):
                continue
            flagged += report.suspicious
            row = {
                "id": str(book.pk),
                "slug": book.slug,
                "status": book.status,
                "page_count": report.page_count,
                "toc_last_page": report.last_page,
                "tail_pages": report.tail_pages,
                "typical_gap": report.typical_gap,
                "suspicious": report.suspicious,
            }
            if options["scan_pdf"] and report.suspicious:
                try:
                    texts = _page_texts(book.file.name, report.last_page + 1, book.page_count)
                except Exception as exc:  # noqa: BLE001 — fayl o'qilmadi: hisobotda ko'rinadi
                    row["scan_error"] = type(exc).__name__
                else:
                    row["missing_headings"] = [
                        {"page": h.page, "kind": h.kind, "number": h.number, "text": h.text[:120]}
                        for h in find_headings(texts)
                    ]
            self._print(row, as_json=options["json"])

        style = self.style.WARNING if flagged else self.style.SUCCESS
        self.stdout.write(style(f"Shubhali kitoblar: {flagged}"))
        if flagged:
            raise SystemExit(1)

    def _print(self, row: dict, *, as_json: bool) -> None:
        if as_json:
            self.stdout.write(json.dumps(row, ensure_ascii=False))
            return
        mark = "!!" if row["suspicious"] else "ok"
        self.stdout.write(
            f"{mark} {row['slug']} ({row['status']}): "
            f"mundarija {row['toc_last_page']}-betda tugaydi, "
            f"kitob {row['page_count']} bet, egasiz {row['tail_pages']} bet "
            f"(odatiy mavzu ~{row['typical_gap']} bet)"
        )
        for heading in row.get("missing_headings", []):
            self.stdout.write(f"     {heading['page']:>4}: {heading['text']}")
        if "scan_error" in row:
            self.stdout.write(f"     PDF o'qilmadi: {row['scan_error']}")


def _is_uuid(value: str) -> bool:
    import uuid

    try:
        uuid.UUID(value)
    except ValueError:
        return False
    return True
