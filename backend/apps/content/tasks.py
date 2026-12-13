"""So'rovni kutdirmaydigan og'ir ishlar Celery orqali: muqova, matn qatlami, bet rasmlari, OCR."""

from celery import shared_task

from . import cover_variants, first_page_cover, ocr, page_images, pdf_files, text_layer
from .models import PdfBook


@shared_task(
    autoretry_for=(OSError,),
    retry_backoff=True,
    max_retries=3,
    ignore_result=True,
)
def generate_cover_variants(book_id: str) -> None:
    book = PdfBook.objects.filter(pk=book_id).first()
    if book is not None:
        cover_variants.generate_variants(book)


@shared_task(
    autoretry_for=(OSError,),
    retry_backoff=True,
    max_retries=3,
    ignore_result=True,
)
def detect_text_layer(book_id: str) -> None:
    """Yangi fayl biriktirilgach: PDF'da matn qatlami bormi (`PdfBook.has_text_layer`)."""
    text_layer.check_book(book_id)


@shared_task(
    autoretry_for=(OSError,),
    retry_backoff=True,
    max_retries=3,
    ignore_result=True,
)
def prepare_pdf_files(book_id: str) -> None:
    """Yangi fayl: watermark olib tashlanadi, yuklab olish nusxasi, matn qatlami, 1-bet muqovasi."""
    source = PdfBook.objects.filter(pk=book_id).values_list("file", flat=True).first()
    pdf_files.prepare_book(book_id)
    text_layer.check_book(book_id)
    first_page_cover.apply(book_id)
    book = PdfBook.objects.filter(pk=book_id).first()
    if book is not None:
        if book.file.name != source:
            page_images.discard(book)  # ekran nusxasi almashdi: eski rasmlarda belgi qolgan
        page_images.request(book)


# `pages` navbati, alohida worker `--concurrency=1` (xat va boshqa vazifalar to'silmaydi). Bir
# chaqiruv — `page_images.BATCH` bet, qolgani uchun o'zini qayta navbatga qo'yadi.
@shared_task(acks_late=True, ignore_result=True, time_limit=1800, soft_time_limit=1740)
def render_pdf_pages(book_id: str, version: str) -> None:
    if page_images.run_batch(book_id, version):
        render_pdf_pages.delay(book_id, version)


# Yopilgan kitobning rasmlari ommaviy saqlashda qolmasin: o'chguncha qayta urinadi (~15 soat).
@shared_task(
    acks_late=True,
    ignore_result=True,
    autoretry_for=(Exception,),
    retry_backoff=60,
    retry_backoff_max=3600,
    max_retries=20,
)
def remove_page_images(book_id: str, versions: list[str]) -> None:
    page_images.remove_versions(book_id, versions)


# `ocr` navbatida (`CELERY_TASK_ROUTES`); vaqt chegarasi to'liq OCR yozilganda belgilanadi.
@shared_task(acks_late=True, ignore_result=True)
def ocr_pdf_book(book_id: str) -> None:
    ocr.run(book_id)
