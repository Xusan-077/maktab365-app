"""Namuna PPTX shablonni faylga yozadi (`pptx_sample.build_template`).

uv run python manage.py make_pptx_template --palette geografiya -o geografiya.pptx
"""

from pathlib import Path

from django.core.management.base import BaseCommand

from apps.presentations.pptx_rules import inspect_template
from apps.presentations.pptx_sample import GEOGRAFIYA, NEUTRAL, build_template

PALETTES = {"neutral": NEUTRAL, "geografiya": GEOGRAFIYA}


class Command(BaseCommand):
    help = "Namuna PPTX shablon (8 maket, matn joylari nomlangan) yasaydi."

    def add_arguments(self, parser):
        parser.add_argument("--palette", choices=sorted(PALETTES), default="neutral")
        parser.add_argument("-o", "--output", required=True)

    def handle(self, *args, palette: str, output: str, **options):
        data = build_template(PALETTES[palette])
        errors = inspect_template(data).errors
        if errors:  # pragma: no cover — testlar qo'riqlaydi
            raise SystemExit(f"Shablon qoidaga mos emas: {errors}")
        Path(output).write_bytes(data)
        self.stdout.write(self.style.SUCCESS(f"{output}: {len(data)} bayt"))
