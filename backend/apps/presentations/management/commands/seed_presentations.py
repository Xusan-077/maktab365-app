"""Dev bazaga namuna prezentatsiyalar: `seed_presentations [--chapter <id> --subject <s>]`.

Faqat DEBUG'da ishlaydi. Standart rejimda har namuna (`seeds/{math,bio,tarix,geo}.json`) fani mos
kelgan eng yuqori sinf kitobiga (avval demo kitoblar) qo'shiladi: kitobda namuna nomli bo'lim
bo'lmasa, oxiriga shunday bo'lim yaratiladi. Mos kitob bo'lmasa namuna o'tkazib yuboriladi.
`--chapter` va `--subject` — bitta namunani aniq bo'limga. Mavjud prezentatsiyaga tegmaydi
(`--force` — slaydlarini namuna bilan almashtiradi). Hammasi nashr qilinadi.
"""

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.db.models import Max

from apps.content.models import PdfBook, PdfBookChapter
from apps.presentations import services
from apps.presentations.models import Presentation, Source

DEMO_MARKER = "demo-seed"
# Namuna qaysi fan kitobiga mos (tema emas: kimyo ham `bio` temasida, lekin hujayra mavzusi emas).
SAMPLE_BOOK_SUBJECTS = {
    "math": ("algebra", "matematika"),
    "bio": ("biologiya", "tabiiy-fan"),
    "tarix": ("tarix",),
    "geo": ("geografiya",),
}


class Command(BaseCommand):
    help = "Namuna prezentatsiyalar (faqat DEBUG)."

    def add_arguments(self, parser):
        parser.add_argument("--chapter", help="Bo'lim id'si (faqat --subject bilan).")
        parser.add_argument("--subject", choices=services.SAMPLE_SUBJECTS)
        parser.add_argument("--force", action="store_true", help="Mavjud slaydlarni almashtirish.")

    def handle(self, *args, **options):
        if not settings.DEBUG:
            raise CommandError("seed_presentations faqat DEBUG=True da ishlaydi.")
        if options["chapter"]:
            if not options["subject"]:
                raise CommandError("--chapter bilan --subject ham bering.")
            chapter = PdfBookChapter.objects.filter(pk=options["chapter"]).first()
            if chapter is None:
                raise CommandError("Bunday bo'lim yo'q.")
            self._seed(options["subject"], chapter, options["force"])
            return
        subjects = [options["subject"]] if options["subject"] else services.SAMPLE_SUBJECTS
        for subject in subjects:
            book = self._book_for(subject)
            if book is None:
                self.stdout.write(self.style.WARNING(f"{subject}: mos kitob yo'q — o'tkazildi"))
                continue
            sample = services.load_sample(subject)
            chapter = self._chapter(book, sample["title"])
            self._seed(subject, chapter, options["force"])

    def _book_for(self, subject: str) -> PdfBook | None:
        slugs = SAMPLE_BOOK_SUBJECTS[subject]
        books = PdfBook.objects.filter(subject__slug__in=slugs).order_by("-grade", "created_at")
        return books.filter(description=DEMO_MARKER).first() or books.first()

    def _chapter(self, book: PdfBook, title: str) -> PdfBookChapter:
        chapter = book.chapters.filter(title=title, parent=None).first()
        if chapter is not None:
            return chapter
        last = book.chapters.aggregate(order=Max("order"), page=Max("page"))
        return PdfBookChapter.objects.create(
            book=book,
            title=title,
            page=last["page"] or 1,
            order=(last["order"] or 0) + 1,
        )

    @transaction.atomic
    def _seed(self, subject: str, chapter: PdfBookChapter, force: bool) -> None:
        sample = services.load_sample(subject)
        existing = Presentation.objects.filter(chapter=chapter).first()
        if existing is not None:
            if force:
                existing.slides = services.clean_slides(sample["slides"])
                existing.save(update_fields=["slides", "updated_at"])
                services.publish(existing)
                self.stdout.write(f"{subject}: yangilandi ({chapter.book.slug})")
            else:
                self.stdout.write(f"{subject}: mavjud ({chapter.book.slug}) — tegilmadi")
            return
        presentation = services.create_presentation(
            None,
            {
                "chapter_id": chapter.pk,
                "title": sample["title"],
                "source": Source.TEMPLATE,
                "subject": sample["subject"],
                "slides": sample["slides"],
            },
        )
        services.publish(presentation)
        self.stdout.write(
            self.style.SUCCESS(f"{subject}: yaratildi — {chapter.book.slug}, bo'lim {chapter.pk}")
        )
