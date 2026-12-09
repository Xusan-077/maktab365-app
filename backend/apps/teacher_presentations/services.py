"""Ustoz taqdimoti fayli: yuklash (R2/S3 multipart yoki lokal), tekshirish, almashtirish.

Tekshiruv va saqlash — admin taqdimotlari bilan bir xil kod (`apps.presentations`): hajm chegarasi
`ADMIN_UPLOAD_MAX_PDF_BYTES`, `%PDF-` imzosi, shifrlanmagan, kamida 1 sahifa; fayl `qpdf` bilan
tez ochiladigan shaklga keltiriladi.
"""

from django.core.files.storage import Storage
from django.db import transaction
from rest_framework import status
from rest_framework.exceptions import APIException

from apps.content.admin_services import UploadError
from apps.content.storage import covers_storage
from apps.presentations import services as deck_services
from apps.presentations import storage as pdf_storage

from .models import TeacherPresentation


class LimitReached(APIException):
    status_code = status.HTTP_409_CONFLICT
    default_code = "presentations_limit"
    default_detail = "Presentation limit reached."


def own(user):
    """Ustoz faqat o'z taqdimotlarini ko'radi: begonaniki 404."""
    return TeacherPresentation.objects.filter(teacher=user)


def _storage() -> Storage:
    return covers_storage()


def _drop(*keys: str) -> None:
    for key in keys:
        pdf_storage.delete(key)


def begin_upload(item: TeacherPresentation, filename: str, size: int, content_type: str):
    deck_services._validate_declared_pdf(filename, size, content_type)
    plan = pdf_storage.start_upload(item.pk, size)
    with transaction.atomic():
        row = TeacherPresentation.objects.select_for_update().get(pk=item.pk)
        old_key, old_upload = row.pending_file, row.pending_upload_id
        row.pending_file, row.pending_upload_id = plan.key, plan.upload_id
        row.save(update_fields=["pending_file", "pending_upload_id", "updated_at"])
    if old_key:  # oldingi tugallanmagan urinish
        pdf_storage.abort_upload(old_key, old_upload)
        pdf_storage.delete(old_key)
    return plan


def _drop_pending(item: TeacherPresentation, key: str, upload_id: str = "") -> None:
    pdf_storage.abort_upload(key, upload_id)
    pdf_storage.delete(key)
    TeacherPresentation.objects.filter(pk=item.pk).update(pending_file="", pending_upload_id="")


def _activate(item: TeacherPresentation, key: str) -> TeacherPresentation:
    """Saqlangan faylni tekshirib biriktiradi; eski fayl tranzaksiyadan keyin o'chadi."""
    try:
        size, pages = deck_services._inspect_stored_pdf(key)
    except Exception:
        _drop_pending(item, key)
        raise
    optimized = deck_services.optimize_stored_pdf(item.pk, key)
    if optimized:
        pdf_storage.delete(key)
        key, size = optimized
    with transaction.atomic():
        row = TeacherPresentation.objects.select_for_update().get(pk=item.pk)
        old_key = row.pdf_file.name if row.pdf_file else ""
        row.pdf_file.name = key
        row.pdf_size, row.page_count = size, pages
        row.pending_file = row.pending_upload_id = ""
        row.save(
            update_fields=[
                "pdf_file",
                "pdf_size",
                "page_count",
                "pending_file",
                "pending_upload_id",
                "updated_at",
            ]
        )
        if old_key and old_key != key:
            _drop(old_key)
    return row


def complete_upload(item: TeacherPresentation, parts: list[dict]) -> TeacherPresentation:
    key, upload_id = item.pending_file, item.pending_upload_id
    if not key or not upload_id:
        raise UploadError("no_pending_upload", 409)
    try:
        pdf_storage.finish_multipart(key, upload_id, parts)
    except UploadError:
        _drop_pending(item, key, upload_id)
        raise
    return _activate(item, key)


def abort_upload(item: TeacherPresentation) -> None:
    if item.pending_file:
        _drop_pending(item, item.pending_file, item.pending_upload_id)


def upload_file(item: TeacherPresentation, pdf) -> TeacherPresentation:
    """Lokal (dev) rejim: fayl backend orqali keladi; R2/S3 da — faqat to'g'ridan-to'g'ri."""
    if pdf_storage.is_remote():
        raise UploadError("direct_upload_required", 409)
    deck_services._validate_declared_pdf(
        pdf.name or "", pdf.size, getattr(pdf, "content_type", "") or "application/pdf"
    )
    head = pdf.read(len(deck_services.PDF_MAGIC))
    pdf.seek(0)
    if not head.startswith(deck_services.PDF_MAGIC):
        raise UploadError("unsupported_type", 415)
    key = _storage().save(pdf_storage.pdf_key(item.pk), pdf)
    return _activate(item, key)


def delete_item(item: TeacherPresentation) -> None:
    pdf_storage.abort_upload(item.pending_file, item.pending_upload_id)
    keys = (item.pdf_file.name if item.pdf_file else "", item.pending_file)
    item.delete()
    _drop(*keys)
