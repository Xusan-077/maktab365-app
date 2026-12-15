"""`apps.books` (Kutubxona) olib tashlangan: modellar `0010_remove_library` bilan o'chiriladi.

Eski migratsiyalar (`0007_book_types`) shu modulning ikki funksiyasini import qiladi, shuning uchun
ular qoldirilgan.
"""

from django.utils.text import slugify

SLUG_MAX = 120

_CYRILLIC = {
    **dict(zip("абвгдезийклмнопрстуфыэ", "abvgdezijklmnoprstufye", strict=True)),
    **{"ж": "j", "х": "x", "ц": "ts", "ч": "ch", "ш": "sh", "щ": "sh", "ю": "yu", "я": "ya"},
    **{"ё": "yo", "ў": "o", "қ": "q", "ғ": "g", "ҳ": "h", "ъ": "", "ь": ""},
}


def make_slug(text: str, fallback: str = "kitob") -> str:
    """URL uchun slug: kirill harflar lotinga o'giriladi, bo'sh chiqsa `fallback`."""
    latin = "".join(_CYRILLIC.get(ch, ch) for ch in text.lower())
    return slugify(latin.replace("'", "").replace("ʻ", ""))[: SLUG_MAX - 6].strip("-") or fallback


def default_book_type_id():
    """Eski `0007_book_types` migratsiyasi uchun: jadval bo'sh, tur kerak emas."""
    return None
