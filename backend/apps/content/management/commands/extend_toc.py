"""Kitob mundarijasi oxiriga bob/mavzular qo'shadi.

Mavjud bo'limlar (`id`, o'yin savollari, slaydlar) saqlanadi.

python manage.py extend_toc --book 9-sinf-jahon-tarixi --rows rows.json            # dry-run
python manage.py extend_toc --book 9-sinf-jahon-tarixi --rows rows.json --apply
cat rows.json | python manage.py extend_toc --book <id|slug> --rows - --apply

`rows.json` — admin API `chapters` shaklidagi qatorlar, `id` siz:
[{"title": "V bob. …", "page": 144, "children": [{"title": "26. …", "page": 145}]}]

`replace_chapters` ro'yxatda yo'q bo'limni o'chiradi (CASCADE: o'yin mavzusi va savollari), shuning
uchun bu buyruq doim mavjud daraxtni to'liq yuboradi va yozgandan keyin eski id'lar joyida ekanini
tekshiradi (aks holda tranzaksiya qaytariladi).
"""

import json
import sys

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from apps.accounts import audit
from apps.content.cache import bump_content_version
from apps.content.models import PdfBook, PdfBookChapter
from apps.content.pdf_services import chapter_errors, replace_chapters
from apps.content.toc_audit import leaf_pages, merge_appended


class Command(BaseCommand):
    help = "Mundarija oxiriga qatorlar qo'shadi (bo'lim id'lari saqlanadi). Standart — dry-run."

    def add_arguments(self, parser):
        parser.add_argument("--book", required=True, help="Kitob id yoki slug")
        parser.add_argument("--rows", required=True, help="JSON fayl yo'li yoki `-` (stdin)")
        parser.add_argument("--apply", action="store_true", help="Haqiqatan yozish")

    def handle(self, *args, **options):
        book = self._book(options["book"])
        raw = sys.stdin.read() if options["rows"] == "-" else _read(options["rows"])
        try:
            new_rows = json.loads(raw)
        except json.JSONDecodeError as exc:
            raise CommandError(f"rows: JSON emas ({exc})") from exc

        tree = book.chapter_tree
        try:
            merged = merge_appended(tree, new_rows)
        except ValueError as exc:
            raise CommandError(f"rows: {exc}") from exc
        if codes := chapter_errors(merged, book.page_count):
            raise CommandError(f"mundarija xatosi: {', '.join(codes)}")

        before_ids = {str(row.pk) for row in PdfBookChapter.objects.filter(book=book)}
        self.stdout.write(
            f"{book.slug}: {len(before_ids)} qator, oxirgi bet {max(leaf_pages(tree), default=0)}, "
            f"kitob {book.page_count} bet. Qo'shiladi:"
        )
        for item in new_rows:
            self.stdout.write(f"  + {item['page']:>4}  {item['title']}")
            for child in item.get("children", []):
                self.stdout.write(f"  + {child['page']:>4}    {child['title']}")

        if not options["apply"]:
            self.stdout.write(self.style.WARNING("dry-run: hech narsa yozilmadi (--apply)"))
            return

        with transaction.atomic():
            replace_chapters(book, merged)
            after_ids = {str(row.pk) for row in PdfBookChapter.objects.filter(book=book)}
            if lost := before_ids - after_ids:
                raise CommandError(f"mavjud bo'limlar yo'qoldi, qaytarildi: {sorted(lost)}")
            audit.record(
                None,
                "update",
                "pdf_book",
                book.pk,
                label=f"extend_toc: +{len(after_ids) - len(before_ids)} qator",
                before={"chapters": len(before_ids)},
                after={"chapters": len(after_ids)},
            )
            transaction.on_commit(bump_content_version)
        self.stdout.write(
            self.style.SUCCESS(
                f"Yozildi: {len(before_ids)} → {len(after_ids)} qator, eski id'lar saqlandi."
            )
        )

    @staticmethod
    def _book(ref: str) -> PdfBook:
        qs = PdfBook.objects.prefetch_related("chapters")
        book = qs.filter(slug=ref).first()
        if book is None:
            try:
                book = qs.filter(pk=ref).first()
            except Exception:  # noqa: BLE001 — UUID emas
                book = None
        if book is None:
            raise CommandError(f"kitob topilmadi: {ref}")
        return book


def _read(path: str) -> str:
    with open(path, encoding="utf-8") as handle:
        return handle.read()
