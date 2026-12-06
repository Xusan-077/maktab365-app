from django.core.management.base import BaseCommand

from apps.presentations.backfill import report
from apps.presentations.models import Presentation


class Command(BaseCommand):
    help = (
        "Migratsiya 0006 dry-run: nechta taqdimot (manba bo'yicha), nechtasining fan/sinf/mavzusi "
        "mundarijadan to'ldiriladi va nechtasi bo'sh qoladi. Hech narsa yozilmaydi; 0006 dan oldin "
        "ham ishlaydi."
    )

    def handle(self, *args, **options):
        rows = Presentation.objects.values_list(
            "source", "chapter__title", "chapter__book__subject__slug", "chapter__book__grade"
        )
        data = report(rows)
        total = sum(data["by_source"].values())
        self.stdout.write(f"Jami taqdimot: {total}")
        for source, count in sorted(data["by_source"].items()):
            self.stdout.write(
                f"  {source}: {count} ta; to'liq to'ldiriladi: {data['filled'][source]}"
            )
        if not data["blank_fields"]:
            self.stdout.write("Bo'sh qoladigan maydon yo'q.")
        for (source, field), count in sorted(data["blank_fields"].items()):
            self.stdout.write(f"  BO'SH qoladi: {source}.{field} — {count} ta")
        self.stdout.write(
            "Eslatma: faqat `pdf` yozuvlar yangi tizimda saqlanadi; `template`/`html` yozuvlar "
            "ko'chirilmaydi (0007 oldidan ro'yxati beriladi)."
        )
