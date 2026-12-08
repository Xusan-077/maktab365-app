"""Fonda ishlar: PPTX shablonli taqdimotni tayyorlash (LibreOffice — faqat worker image'ida)."""

from celery import shared_task

from . import pptx_services


# LibreOffice uzoq ishlashi mumkin: vaqt chegarasi `PPTX_CONVERT_TIMEOUT` dan katta.
@shared_task(acks_late=True, ignore_result=True, time_limit=300, soft_time_limit=240)
def render_pptx_deck(deck_id: str, token: str) -> None:
    pptx_services.render(deck_id, token)


@shared_task(acks_late=True, ignore_result=True, time_limit=300, soft_time_limit=240)
def render_template_preview(template_id: str, theme: bool = True) -> None:
    pptx_services.refresh_template_assets(template_id, theme)


@shared_task(acks_late=True, ignore_result=True, time_limit=300, soft_time_limit=240)
def render_deck_preview(preview_id: str) -> None:
    pptx_services.render_preview(preview_id)
