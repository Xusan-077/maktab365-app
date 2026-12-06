"""Og'ir ishlar Celery orqali: PDF taqdimot sahifalarini rasmga aylantirish."""

from celery import shared_task

from . import pages


# Katta PDF (100+ sahifa) umumiy 5 daqiqalik chegaradan oshishi mumkin.
@shared_task(ignore_result=True, time_limit=20 * 60, soft_time_limit=19 * 60)
def render_pdf_pages(presentation_id: str, key: str) -> None:
    pages.render_pdf_pages(presentation_id, key)
