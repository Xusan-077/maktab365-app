from django.db import transaction
from django.db.models.signals import post_delete, post_save
from django.dispatch import receiver

from apps.content.cache import bump_content_version

from .models import GameTopic, Question


@receiver([post_save, post_delete], sender=GameTopic)
@receiver([post_save, post_delete], sender=Question)
def invalidate_topics_cache(sender, **kwargs):
    """Mavzu yoki savol o'zgarsa o'ynaladigan mavzular ro'yxati va sonlari ham o'zgaradi."""
    transaction.on_commit(bump_content_version)
