"""Prezentatsiya fayllari saqlash yo'llari. PDF betlari (WebP) ommaviy `covers` saqlashida,
taxmin qilib bo'lmaydigan nomlar bilan: `presentations/<id>/<32 hex>.webp`."""

from apps.content.storage import covers_storage


def page_url(key: str) -> str:
    return covers_storage().url(key)
