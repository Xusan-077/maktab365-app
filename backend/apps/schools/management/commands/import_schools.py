from pathlib import Path

from django.core.management.base import BaseCommand, CommandError

from apps.schools.services import import_schools


class Command(BaseCommand):
    help = "Maktablarni fayldan import qiladi: har qator `tuman_kodi;raqam[;nom]` (UTF-8)."

    def add_arguments(self, parser):
        parser.add_argument("path")
        parser.add_argument("--dry-run", action="store_true")

    def handle(self, *args, path, dry_run, **options):
        result = import_schools(Path(path).read_text(encoding="utf-8-sig"), dry_run=dry_run)
        if result["errors"]:
            for error in result["errors"]:
                self.stderr.write(f"{error['line']}: {error['code']}")
            raise CommandError("Import bekor qilindi: hech narsa saqlanmadi.")
        self.stdout.write(f"created={result['created']} updated={result['updated']}")
