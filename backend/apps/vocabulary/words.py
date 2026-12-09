"""So'z o'yini mantiqi (sof funksiyalar, bazaga bog'liq emas): normallashtirish, harflarni
aralashtirish, harf olib tashlash, muqobil javoblar va noto'g'ri variantlar.

Belgi harf bo'lmasa (probel, defis, apostrof) — «qotgan»: o'rnidan siljimaydi va olib tashlanmaydi.
"""

import random
import unicodedata
from collections.abc import Collection, Iterable
from dataclasses import dataclass
from itertools import combinations

APOSTROPHES = str.maketrans(dict.fromkeys("’‘ʼʻ`´", "'"))
DASHES = str.maketrans(dict.fromkeys("‐‑‒–—−", "-"))

ALPHABETS = {
    "en": ("aeiou", "bcdfghjklmnpqrstvwxyz"),
    "ru": ("аеиоуыэюя", "бвгджзйклмнпрстфхцчшщ"),
}
OPTION_COUNT = 4
#: Bitta to'plamdagi so'zlar soni.
SET_SIZE = 30
_ATTEMPTS = 60


def clean(word: str) -> str:
    """Saqlanadigan ko'rinish: ortiqcha probelsiz, apostrof va defislar bir xil belgida."""
    text = unicodedata.normalize("NFC", word or "").translate(APOSTROPHES).translate(DASHES)
    return " ".join(text.split())


def normalize(word: str) -> str:
    """Taqqoslash kaliti: katta-kichik harf va ё/е farqsiz."""
    return clean(word).casefold().replace("ё", "е")


def split_sets[T](items: list[T], size: int = SET_SIZE) -> list[list[T]]:
    """Tartiblangan ro'yxat → `size` talik to'plamlar (oxirgisi kamroq bo'lishi mumkin)."""
    return [items[start : start + size] for start in range(0, len(items), size)]


def letter_positions(word: str) -> list[int]:
    return [index for index, char in enumerate(word) if char.isalpha()]


def _segments(word: str) -> list[list[int]]:
    """Qotgan belgilar orasidagi harf bo'laklari (indekslar)."""
    segments: list[list[int]] = [[]]
    for index, char in enumerate(word):
        if char.isalpha():
            segments[-1].append(index)
        elif segments[-1]:
            segments.append([])
    return [segment for segment in segments if segment]


def _shuffled(word: str, groups: list[list[int]], rng: random.Random) -> str:
    chars = list(word)
    for group in groups:
        letters = [word[index] for index in group]
        rng.shuffle(letters)
        for index, letter in zip(group, letters, strict=True):
            chars[index] = letter
    return "".join(chars)


def scramble(word: str, rng: random.Random, forbidden: Collection[str] = ()) -> str | None:
    """Aralashtirilgan so'z — asl so'zga (va `forbidden` dagi so'zlarga) hech qachon teng emas.

    Avval har bo'lak o'z ichida aralashtiriladi (`ice-cream` o'qilishi oson qoladi), bo'lmasa
    hamma harflar orasida. Imkonsiz bo'lsa (bitta harf, hammasi bir xil) — `None`.
    """
    banned = {normalize(item) for item in forbidden} | {normalize(word)}
    for groups in (_segments(word), [letter_positions(word)]):
        for _ in range(_ATTEMPTS):
            shown = _shuffled(word, groups, rng)
            if normalize(shown) not in banned:
                return shown
    return None


def _same_shape(key: str, other: str) -> bool:
    """Uzunlik teng va qotgan belgilar aynan bir joyda."""
    return len(key) == len(other) and all(
        (a.isalpha() and b.isalpha()) or a == b for a, b in zip(key, other, strict=True)
    )


def anagrams(word: str, base: Iterable[str]) -> list[str]:
    """Bazadagi shu harflardan yig'iladigan boshqa so'zlar."""
    key = normalize(word)
    letters = sorted(key)
    return [
        other
        for other in base
        if (found := normalize(other)) != key
        and _same_shape(key, found)
        and sorted(found) == letters
    ]


def missing_count(word: str, level: str) -> int:
    """Olib tashlanadigan harflar: A — 1, B — 1–2, C — 2–3; so'z harflarining yarmidan oshmaydi."""
    letters = len(letter_positions(word))
    if level.startswith("A"):
        wanted = 1
    elif level.startswith("B"):
        wanted = 2 if letters >= 6 else 1
    else:
        wanted = 3 if letters >= 8 else 2
    return min(wanted, letters // 2)


@dataclass(frozen=True)
class Mask:
    pattern: list[str | None]
    missing: tuple[int, ...]
    #: Birinchi element — asl so'z, qolganlari — shu andozaga mos boshqa so'zlar.
    accepted: list[str]


def mask(word: str, count: int, base: Iterable[str], rng: random.Random) -> Mask | None:
    """`count` ta harfni olib tashlaydi. Javobi bazada yagona bo'ladigan pozitsiya afzal;
    bunday pozitsiya bo'lmasa eng kam muqobillisi tanlanadi va muqobillar `accepted` ga kiradi.
    """
    positions = letter_positions(word)
    if count < 1 or count > len(positions):
        return None
    key = normalize(word)
    # Faqat farqi `count` dan oshmaydigan so'zlar raqib bo'la oladi.
    rivals: list[tuple[str, set[int]]] = []
    for other in base:
        found = normalize(other)
        if found == key or not _same_shape(key, found):
            continue
        diff = {index for index, (a, b) in enumerate(zip(key, found, strict=True)) if a != b}
        if len(diff) <= count:
            rivals.append((other, diff))

    choices = list(combinations(positions, count))
    rng.shuffle(choices)
    best: tuple[int, ...] = choices[0]
    fewest: list[str] | None = None
    for missing in choices:
        matches = [other for other, diff in rivals if diff.issubset(missing)]
        if fewest is None or len(matches) < len(fewest):
            best, fewest = missing, matches
        if not matches:
            break
    pattern = [None if index in best else char for index, char in enumerate(word)]
    return Mask(pattern=pattern, missing=best, accepted=[word, *(fewest or [])])


def _distractor(letter: str, language: str, rng: random.Random) -> str:
    """Shu turdagi (unli/undosh) boshqa harf — asl harf registrida."""
    vowels, consonants = ALPHABETS[language]
    lower = letter.casefold().replace("ё", "е")
    pool = vowels if lower in vowels else consonants
    chosen = rng.choice([item for item in pool if item != lower])
    return chosen.upper() if letter.isupper() else chosen


def letter_options(
    word: str,
    missing: tuple[int, ...],
    language: str,
    base: Iterable[str],
    rng: random.Random,
) -> list[str]:
    """Variantlar: har biri bo'sh joylarning hammasini to'ldiradi (tartib bilan). Noto'g'ri
    variant bazadagi hech bir haqiqiy so'zni hosil qilmaydi."""
    correct = "".join(word[index] for index in missing)
    real = {normalize(item) for item in base} | {normalize(word)}
    options = {normalize(correct): correct}
    for _ in range(_ATTEMPTS * OPTION_COUNT):
        if len(options) == OPTION_COUNT:
            break
        letters = [_distractor(letter, language, rng) for letter in correct]
        # Bir nechta bo'sh joyda ba'zi harflar to'g'ri qolishi mumkin — variantlar o'xshashroq.
        if len(letters) > 1 and rng.random() < 0.5:
            keep = rng.randrange(len(letters))
            letters[keep] = correct[keep]
        option = "".join(letters)
        filled = list(word)
        for index, letter in zip(missing, option, strict=True):
            filled[index] = letter
        if normalize("".join(filled)) not in real:
            options.setdefault(normalize(option), option)
    result = list(options.values())
    rng.shuffle(result)
    return result
