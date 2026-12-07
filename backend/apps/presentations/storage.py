"""Prezentatsiya fayllari saqlash yo'llari. Hammasi ommaviy `covers` saqlashida, taxmin qilib
bo'lmaydigan nomlar bilan: `presentations/<id>/<32 hex>.<kengaytma>`.

PDF taqdimot darsliklar kabi yuklanadi (`apps/content/pdf_storage.py` andozasi): R2/S3 da brauzer
faylni multipart bilan imzolangan URL'larga to'g'ridan-to'g'ri PUT qiladi (baytlar Vercel BFF va
Django'dan o'tmaydi), lokal (dev) saqlashda — backend orqali (`proxy`).
"""

import uuid

import structlog
from django.conf import settings

from apps.content.admin_services import UploadError
from apps.content.pdf_storage import (
    PDF_MIME,
    UploadPlan,
    content_disposition,
    part_count,
    part_size_for,
)
from apps.content.storage import covers_storage

logger = structlog.get_logger(__name__)

# Ommaviy bucket: obyekt kaliti uuid bilan noyob, almashtirilganda yangi kalit — uzoq kesh xavfsiz.
CACHE_CONTROL = "public, max-age=31536000, immutable"


def page_url(key: str) -> str:
    return covers_storage().url(key)


def file_url(key: str) -> str | None:
    """HTML taqdimot va muqova (ommaviy saqlash); kalit bo'sh bo'lsa `None`."""
    return covers_storage().url(key) if key else None


def pdf_key(presentation_id) -> str:
    return f"presentations/{presentation_id}/{uuid.uuid4().hex}.pdf"


def is_remote() -> bool:
    """`covers` saqlashi S3-mos (R2) bo'lsa — to'g'ridan-to'g'ri yuklash."""
    return hasattr(covers_storage(), "bucket_name")


def _client():
    return covers_storage().connection.meta.client


def _bucket() -> str:
    return covers_storage().bucket_name


def start_upload(presentation_id, size: int) -> UploadPlan:
    key = pdf_key(presentation_id)
    if not is_remote():
        return UploadPlan("proxy", key)
    ttl = settings.PDF_SIGNED_URL_SECONDS
    part_size = part_size_for(size)
    upload_id = _client().create_multipart_upload(
        Bucket=_bucket(), Key=key, ContentType=PDF_MIME, CacheControl=CACHE_CONTROL
    )["UploadId"]
    urls = tuple(
        _client().generate_presigned_url(
            "upload_part",
            Params={"Bucket": _bucket(), "Key": key, "UploadId": upload_id, "PartNumber": number},
            ExpiresIn=ttl,
        )
        for number in range(1, part_count(size, part_size) + 1)
    )
    return UploadPlan("direct", key, upload_id, part_size, urls)


def abort_upload(key: str, upload_id: str) -> None:
    """Tugallanmagan multipart'ni bekor qiladi (xato bo'lsa ham indamaydi)."""
    if key and upload_id and is_remote():
        try:
            _client().abort_multipart_upload(Bucket=_bucket(), Key=key, UploadId=upload_id)
        except Exception:  # noqa: BLE001 — tozalash urinishi, asosiy oqimni buzmasin
            logger.warning("presentation_abort_upload_failed", key=key)


def finish_multipart(key: str, upload_id: str, parts: list[dict]) -> None:
    ordered = sorted(parts, key=lambda part: part["part_number"])
    numbers = [part["part_number"] for part in ordered]
    if not numbers or numbers != list(range(1, len(numbers) + 1)):
        raise UploadError("invalid_parts")
    try:
        _client().complete_multipart_upload(
            Bucket=_bucket(),
            Key=key,
            UploadId=upload_id,
            MultipartUpload={
                "Parts": [{"PartNumber": p["part_number"], "ETag": p["etag"]} for p in ordered]
            },
        )
    except Exception as exc:  # noqa: BLE001 — boto xatolari turli; mijozga bitta kod
        raise UploadError("upload_incomplete", 400) from exc


def delete(key: str) -> None:
    if key:
        try:
            covers_storage().delete(key)
        except Exception:  # noqa: BLE001 — yetim fayl asosiy amalni buzmasin
            logger.warning("presentation_file_delete_failed", key=key)


def download_url(key: str, filename: str) -> str:
    """Admin «Yuklab olish»: R2/S3 da `attachment` bilan imzolangan URL (fayl nomi bilan), lokal
    saqlashda — ommaviy URL (dev; brauzer o'zi ochadi)."""
    if not is_remote():
        return covers_storage().url(key)
    return _client().generate_presigned_url(
        "get_object",
        Params={
            "Bucket": _bucket(),
            "Key": key,
            "ResponseContentDisposition": content_disposition(filename),
        },
        ExpiresIn=settings.PDF_SIGNED_URL_SECONDS,
    )
