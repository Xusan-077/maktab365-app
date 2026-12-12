"""Kitob xaritasi: mundarijaga qo'shimcha — karta foni, o'yin va taqdimot bor-yo'qligi."""

from apps.games.services import playable_topics
from apps.presentations.services import public_presentations


def map_items(book) -> list[dict]:
    """Faqat ko'rsatadigan narsasi bor mavzular (qolganlari mundarijaning o'zidan chiziladi)."""
    games = set(playable_topics().filter(chapter__book=book).values_list("chapter_id", flat=True))
    decks = set(
        public_presentations().filter(chapter__book=book).values_list("chapter_id", flat=True)
    )
    items = []
    for chapter in book.chapters.all():
        image = chapter.map_image.url if chapter.map_image else None
        if image or chapter.pk in games or chapter.pk in decks:
            items.append(
                {
                    "chapter_id": chapter.pk,
                    "image": image,
                    "has_game": chapter.pk in games,
                    "has_presentation": chapter.pk in decks,
                }
            )
    return items
