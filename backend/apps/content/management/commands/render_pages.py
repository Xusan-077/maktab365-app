"""Darslik betlarini WebP'ga aylantirish (to'xtasa, qayta ishga tushirilganda davom etadi).

python manage.py render_pages --book 9-sinf-algebra   # bitta kitob
python manage.py render_pages                         # barcha mos va tayyor bo'lmaganlar
python manage.py render_pages --book … --force        # yangi versiya bilan qaytadan
"""

from django.core.management.base import BaseCommand, CommandError

from apps.content import page_images
from apps.content.models import PagesStatus, PdfBook


class Command(BaseCommand):
    help = "PDF darslik betlarini WebP rasmlarga aylantiradi (ommaviy `covers` saqlashiga)."

    def add_arguments(self, parser):
        parser.add_argument("--book", help="Bitta kitob slug'i")
        parser.add_argument(
            "--force", action="store_true", help="Tayyorlarini ham qayta aylantirish"
        )

    def handle(self, *args, **options):
        # Nashr qilingan va yuklab olish ochiq kitoblar (`page_images.eligible` kabi).
        books = PdfBook.objects.published().filter(allow_download=True)
        if options["book"]:
            books = books.filter(slug=options["book"])
            if not books.exists():
                raise CommandError(
                    "Kitob topilmadi, nashr qilinmagan yoki yuklab olish o'chirilgan."
                )
        done = failed = 0
        for book in books.order_by("grade", "slug").iterator():
            if book.pages_status == PagesStatus.DONE and not options["force"]:
                continue
            # Buyruq qo'lda ishga tushiriladi: "navbatda" qolib ketgan holat ham davom ettiriladi.
            PdfBook.objects.filter(pk=book.pk).update(pages_updated_at=None)
            version = page_images.start(book, options["force"])
            if version is None:
                continue
            while page_images.run_batch(book.pk, version, limit=10):
                book.refresh_from_db()
                self.stdout.write(f"{book.slug}: {book.pages_done}/{book.page_count}")
            book.refresh_from_db()
            if book.pages_status == PagesStatus.DONE:
                done += 1
                self.stdout.write(f"tayyor: {book.slug} ({book.pages_done} bet)")
            else:
                failed += 1
                self.stderr.write(f"aylantirilmadi: {book.slug} ({book.pages_error})")
        self.stdout.write(self.style.SUCCESS(f"Tayyor: {done}, xato: {failed}"))
