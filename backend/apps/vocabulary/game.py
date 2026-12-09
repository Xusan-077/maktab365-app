"""O'yin topshiriqlari: bazadan tasodifiy so'zlar, ularning aralash yoki bo'shliqli ko'rinishi."""

import random

from . import words
from .models import VocabularyWord

SCRAMBLE = "scramble"
MISSING = "missing"
MODES = (SCRAMBLE, MISSING)
MIXED = "mixed"
ROUND_MODES = (*MODES, MIXED)
#: Bitta o'yinda birlashtirish mumkin bo'lgan to'plamlar.
MAX_SETS = 2
COUNTS = (10, 20, 30)


def _puzzle(row: VocabularyWord, mode: str, base: list[str], rng: random.Random) -> dict | None:
    """Bu so'zdan shu rejimda topshiriq chiqmasa (bitta harf va h.k.) — `None`."""
    word = row.word
    if mode == SCRAMBLE:
        others = words.anagrams(word, base)
        shown = words.scramble(word, rng, forbidden=others)
        if shown is None:
            return None
        return {
            "pattern": [None if char.isalpha() else char for char in word],
            "tiles": [char for char in shown if char.isalpha()],
            "options": [],
            "accepted": [word, *others],
        }
    mask = words.mask(word, words.missing_count(word, row.level), base, rng)
    if mask is None:
        return None
    return {
        "pattern": mask.pattern,
        "tiles": [],
        "options": words.letter_options(word, mask.missing, row.language, base, rng),
        "accepted": mask.accepted,
    }


def set_ids(language: str, level: str) -> list[list]:
    """To'plamlar bazada saqlanmaydi: faol so'zlar qo'shilgan tartibda (`id` — tasodifiy UUID,
    shuning uchun `created_at`) bo'linadi — yangi so'z oxirgi to'plamga tushadi."""
    pool = VocabularyWord.objects.filter(language=language, level=level, is_active=True)
    return words.split_sets(list(pool.order_by("created_at", "pk").values_list("pk", flat=True)))


def set_info(number: int, ids: list) -> dict:
    start = (number - 1) * words.SET_SIZE + 1
    return {"number": number, "start": start, "end": start + len(ids) - 1, "count": len(ids)}


def set_words(ids: list) -> list[VocabularyWord]:
    rows = VocabularyWord.objects.in_bulk(ids)
    return [rows[pk] for pk in ids]


def _any_puzzle(row: VocabularyWord, mode: str, base: list[str], rng: random.Random):
    """`mixed` — tasodifiy tur; so'zdan u chiqmasa ikkinchisi."""
    modes = rng.sample(MODES, len(MODES)) if mode == MIXED else [mode]
    for item_mode in modes:
        if (puzzle := _puzzle(row, item_mode, base, rng)) is not None:
            return {"word_row": row, "mode": item_mode, **puzzle}
    return None


def build_round(
    language: str,
    levels: list[str],
    mode: str,
    count: int,
    sets: list[int] | None = None,
    rng: random.Random | None = None,
) -> list[dict]:
    """`count` tagacha takrorlanmas topshiriq. `sets` berilsa — shu to'plam(lar)ning hamma
    so'zlari (`count` e'tiborsiz, daraja bitta)."""
    rng = rng or random.Random()  # noqa: S311 — o'yin tasodifi, kriptografiya emas
    if sets:
        chunks = set_ids(language, levels[0])
        ids = [pk for number in sets if number <= len(chunks) for pk in chunks[number - 1]]
        count = len(ids)
    else:
        pool = VocabularyWord.objects.filter(language=language, is_active=True, level__in=levels)
        ids = list(pool.order_by().values_list("pk", flat=True))
    rng.shuffle(ids)
    # Muqobil javoblar uchun tilning hamma so'zlari (nofaollari ham haqiqiy so'z).
    base = list(
        VocabularyWord.objects.filter(language=language).order_by().values_list("word", flat=True)
    )

    items: list[dict] = []
    step = max(count * 2, 1)
    for start in range(0, len(ids), step):
        chunk = ids[start : start + step]
        for row in set_words(chunk):
            if (puzzle := _any_puzzle(row, mode, base, rng)) is None:
                continue
            items.append(puzzle)
            if len(items) == count:
                return items
    return items
