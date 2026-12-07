"""Mavjud PPTX shablonlar uchun kartadagi rasmni chizish (LibreOffice kerak — worker'da).

`manage.py template_previews [--missing-only]`
"""

from django.core.management.base import BaseCommand

from apps.presentations.models import PptxTemplate
from apps.presentations.pptx_services import build_template_preview


class Command(BaseCommand):
    help = "PPTX shablonlarning kartadagi rasmini (titul slayd namunasi) chizadi."

    def add_arguments(self, parser):
        parser.add_argument("--missing-only", action="store_true", help="Faqat rasmi yo'qlar")

    def handle(self, *args, missing_only: bool = False, **options):
        templates = PptxTemplate.objects.all()
        if missing_only:
            templates = templates.filter(preview="")
        done = failed = 0
        for template in templates.only("pk"):
            if build_template_preview(template.pk):
                done += 1
            else:
                failed += 1
        self.stdout.write(f"Chizildi: {done}, chizilmadi: {failed}")
