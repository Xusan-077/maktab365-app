"""Mavjud PDF taqdimotlarni pdf.js uchun tez ochiladigan shaklga keltiradi (qpdf qayta yozish).

Yangi yuklanganlar `services._activate_pdf` da o'zi optimallashtiriladi; bu buyruq undan oldingi
fayllar uchun. Standart — faqat ro'yxat (hech narsa o'zgarmaydi); `--apply` bilan har PDF'ning
optimallashtirilgan nusxasi yangi kalitda saqlanadi, taqdimot unga o'tadi, eski fayl tranzaksiyadan
keyin o'chiriladi. Mazmun (sahifalar, rasm, matn) o'zgarmaydi. Allaqachon object stream'li fayl
(`/ObjStm`) o'tkazib yuboriladi — buyruqni qayta ishga tushirish xavfsiz.
"""

from django.core.management.base import BaseCommand
from django.db import transaction

from apps.content.storage import covers_storage
from apps.presentations import services
from apps.presentations.models import Presentation, Source

HEAD_BYTES = 2 * 1024 * 1024


def _already_optimized(key: str) -> bool:
    with covers_storage().open(key, "rb") as handle:
        return b"/ObjStm" in handle.read(HEAD_BYTES)


class Command(BaseCommand):
    help = "PDF taqdimotlarni pdf.js Range uchun optimallashtiradi (standart: faqat ro'yxat)."

    def add_arguments(self, parser):
        parser.add_argument("--apply", action="store_true", help="Almashtirish.")
        parser.add_argument("--id", action="append", default=[], help="Faqat shu taqdimot(lar).")

    def handle(self, *args, apply: bool, id: list[str], **options):
        rows = Presentation.objects.filter(source=Source.PDF).exclude(pdf_file="")
        rows = rows.order_by("created_at")
        if id:
            rows = rows.filter(pk__in=id)
        done = skipped = failed = 0
        for row in rows:
            key = row.pdf_file.name
            label = f'{row.pk} "{row.title[:50]}" {row.pdf_size / 1e6:.1f} MB'
            try:
                if _already_optimized(key):
                    skipped += 1
                    self.stdout.write(f"  o'tkazildi (optimallashgan): {label}")
                    continue
            except OSError:
                failed += 1
                self.stdout.write(self.style.WARNING(f"  fayl o'qilmadi: {label}"))
                continue
            if not apply:
                done += 1
                self.stdout.write(f"  optimallashtiriladi: {label}")
                continue
            result = services.optimize_stored_pdf(row.pk, key)
            if result is None:
                failed += 1
                self.stdout.write(self.style.WARNING(f"  bo'lmadi (asl fayl qoldi): {label}"))
                continue
            new_key, size = result
            with transaction.atomic():
                locked = Presentation.objects.select_for_update().get(pk=row.pk)
                if locked.pdf_file.name != key:  # shu orada admin boshqa fayl yukladi
                    services._drop_files(new_key)
                    skipped += 1
                    continue
                locked.pdf_file.name, locked.pdf_size = new_key, size
                locked.save(update_fields=["pdf_file", "pdf_size", "updated_at"])
                services._drop_files(key)
            done += 1
            self.stdout.write(f"  tayyor: {label} -> {size / 1e6:.1f} MB")
        verb = "optimallashtirildi" if apply else "optimallashtiriladi (--apply bilan)"
        self.stdout.write(
            self.style.SUCCESS(f"{done} ta {verb}, {skipped} ta o'tkazildi, {failed} ta xato.")
        )
