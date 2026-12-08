"""Mavjud `design` shablonlar uchun HTML temasini (fon rasmlari, uslub) chiqarish.

LibreOffice kerak (backend/worker image'ida). `manage.py template_themes [--missing-only]`
"""

from django.core.management.base import BaseCommand

from apps.presentations.models import PptxTemplate, TemplateKind
from apps.presentations.pptx_services import build_template_theme


class Command(BaseCommand):
    help = "PPTX shablonlarning HTML temasini (titul va oddiy slayd foni, uslub) chiqaradi."

    def add_arguments(self, parser):
        parser.add_argument("--missing-only", action="store_true", help="Faqat temasi yo'qlar")

    def handle(self, *args, missing_only: bool = False, **options):
        templates = PptxTemplate.objects.filter(kind=TemplateKind.DESIGN)
        if missing_only:
            templates = templates.filter(html_theme={})
        done = failed = 0
        for template in templates.only("pk"):
            if build_template_theme(template.pk):
                done += 1
            else:
                failed += 1
        self.stdout.write(f"Tayyor: {done}, chiqmadi: {failed}")
