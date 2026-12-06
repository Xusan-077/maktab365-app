"""Mavjud PDF taqdimotlar uchun sahifa rasmlarini tayyorlash (o'quvchi PDF'ni emas, rasmlarni
ko'radi). Standart — faqat rasmi yo'qlari; `--all` — hammasi; `--sync` — Celery'siz.
Celery'siz rejim shu jarayonda ishlaydi."""

from django.core.management.base import BaseCommand

from apps.presentations.models import Presentation, Source
from apps.presentations.pages import render_pdf_pages
from apps.presentations.tasks import render_pdf_pages as render_task


class Command(BaseCommand):
    help = "PDF taqdimot sahifalarini WebP rasmga aylantiradi"

    def add_arguments(self, parser):
        parser.add_argument("--all", action="store_true", help="Rasmi borlarini ham qayta chizish")
        parser.add_argument("--sync", action="store_true", help="Celery'siz, shu jarayonda")
        parser.add_argument("--dry-run", action="store_true")

    def handle(self, *args, **options):
        queryset = Presentation.objects.filter(source=Source.PDF).exclude(pdf_file="")
        if not options["all"]:
            queryset = queryset.filter(page_images=[])
        count = 0
        for presentation in queryset.only("id", "title", "pdf_file"):
            count += 1
            key = presentation.pdf_file.name
            self.stdout.write(f"{presentation.pk} {presentation.title}")
            if options["dry_run"]:
                continue
            if options["sync"]:
                render_pdf_pages(presentation.pk, key)
            else:
                render_task.delay(str(presentation.pk), key)
        self.stdout.write(self.style.SUCCESS(f"{count} ta taqdimot"))
