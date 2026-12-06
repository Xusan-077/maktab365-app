"""Mavjud PDF taqdimotlar uchun sahifa rasmlarini tayyorlash (o'quvchi PDF'ni emas, rasmlarni
ko'radi). Standart — faqat rasmi yo'qlari (predeploy'da ham ishlaydi); `--all` — hammasi;
`--sync` — Celery'siz, shu jarayonda."""

from django.core.management.base import BaseCommand

from apps.presentations import services
from apps.presentations.models import Presentation, Source
from apps.presentations.pages import render_pdf_pages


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
        queued = skipped = 0
        for presentation in queryset:
            self.stdout.write(f"{presentation.pk} {presentation.title}")
            if options["dry_run"]:
                continue
            if options["sync"]:
                render_pdf_pages(presentation.pk, presentation.pdf_file.name)
                queued += 1
                continue
            try:
                services.rerender_pdf(presentation)
                queued += 1
            except services.RenderInProgress:
                skipped += 1  # allaqachon tayyorlanmoqda
        self.stdout.write(
            self.style.SUCCESS(f"{queued} ta navbatga qo'yildi, {skipped} tasi jarayonda")
        )
