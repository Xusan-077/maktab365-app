from django.db import transaction
from django.db.models.signals import post_delete, post_save
from django.dispatch import receiver

from . import page_images
from .cache import bump_content_version
from .models import PdfBook, PdfBookChapter, Subject


@receiver([post_save, post_delete], sender=Subject)
@receiver([post_save, post_delete], sender=PdfBook)
@receiver([post_save, post_delete], sender=PdfBookChapter)
def invalidate_content_cache(sender, **kwargs):
    """Nashr/tahrir/o'chirish: ochiq API keshi tozalanadi (tranzaksiya tugagach)."""
    transaction.on_commit(bump_content_version)


@receiver(post_save, sender=PdfBook)
def hide_pages_of_closed_book(sender, instance, **kwargs):
    """Yuklab olish o'chirilsa bet rasmlari ommaviy saqlashda qolmaydi (har qanday yo'lda)."""
    if not instance.allow_download and (instance.pages_version or instance.pages_pending_version):
        page_images.discard(instance)
