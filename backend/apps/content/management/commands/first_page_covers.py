"""Muqovasi yo'q (`auto`) mavjud kitoblarga PDF'ning 1-betini muqova qilib qo'yadi.

python manage.py first_page_covers
python manage.py first_page_covers --dry-run
"""

from django.core.management.base import BaseCommand

from apps.content import first_page_cover
from apps.content.models import CoverMode, PdfBook


class Command(BaseCommand):
    help = "cover_mode=auto kitoblarga PDF 1-betidan muqova (first_page)."

    def add_arguments(self, parser):
        parser.add_argument("--dry-run", action="store_true", help="Faqat ro'yxatni yozadi")

    def handle(self, *args, **options):
        books = PdfBook.objects.filter(cover_mode=CoverMode.AUTO).exclude(file="")
        done = failed = 0
        for book in books.order_by("grade", "slug").iterator():
            if options["dry_run"]:
                self.stdout.write(f"[dry-run] {book.slug}")
                continue
            if first_page_cover.apply(book.pk):
                done += 1
            else:
                failed += 1
                self.stderr.write(f"o'tkazib yuborildi: {book.slug}")
        if not options["dry_run"]:
            self.stdout.write(self.style.SUCCESS(f"Tayyor: {done}, o'tkazib yuborilgan: {failed}"))
