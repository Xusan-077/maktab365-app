"""Kutubxona (`apps.books`) olib tashlandi: jadvallar bazadan o'chadi.

Bu migratsiya kitoblar, turlar, o'qish progressi, xatcho'plar va test javoblarini o'chiradi.
Orqaga qaytarish jadvallarni bo'sh holda qayta yaratadi (ma'lumot tiklanmaydi).
"""

from django.db import migrations

# Bog'liqlar avval: FK bilan bog'langan modellar o'zi ishora qilganidan oldin o'chadi.
MODELS = [
    "AnswerAttempt",
    "AnswerKeyItem",
    "SheetAnswer",
    "Bookmark",
    "UserBookProgress",
    "BookChapter",
    "BookPage",
    "Book",
    "BookType",
]


class Migration(migrations.Migration):
    dependencies = [
        ("books", "0009_remove_server_annotations"),
    ]

    operations = [migrations.DeleteModel(name=name) for name in MODELS]
