"""Matnni qutiga sig'dirish: shrift eng kattasidan eng kichigigacha (`min_pt`) kamaytiriladi.

PowerPoint va LibreOffice shriftlarni turlicha o'lchaydi, shuning uchun belgilar eni taxminan
(em ulushida) hisoblanadi va biroz zaxira qoldiriladi (`SAFETY`). Asosiy himoya — schema
belgi chegaralari; `fit` faqat ular ichida matnni chiroyli joylashtiradi.
"""

import math
from dataclasses import dataclass

NARROW = set("iljtfrI.,;:'!|()[]`\"‘’ʻ")
WIDE = set("mwMWЖШЩЮмшщжю@%")
SAFETY = 1.08  # en bo'yicha zaxira
STEP = 0.5
NO_FIT = 10**6
# Qator balandligi (o'lchamga nisbatan): PPTX'da qator oralig'i 100% — shriftga qarab ~1.17–1.22.
LINE = 1.25
PARAGRAPH_GAP = 0.35  # xatboshidan keyingi bo'shliq (o'lchamga nisbatan)
TOLERANCE = 0.5  # pt: EMU yaxlitlashi o'lchangan quti balandligini biroz kamaytiradi


def char_em(char: str, bold: bool) -> float:
    if char == " ":
        em = 0.28
    elif char in NARROW:
        em = 0.3
    elif char in WIDE:
        em = 0.86
    elif char.isupper() or char.isdigit():
        em = 0.64 if char.isupper() else 0.56
    else:
        em = 0.55
    return em * (1.08 if bold else 1.0)


def text_em(text: str, bold: bool) -> float:
    return sum(char_em(char, bold) for char in text)


def line_count(
    text: str, width_pt: float, size_pt: float, bold: bool, allow_break: bool = True
) -> int:
    """So'zlar bo'yicha o'rash: nechta qator bo'ladi. `allow_break=False` da qatorga sig'maydigan
    so'z bo'lsa — sig'maydi (`NO_FIT`): bunday o'lcham tanlanmaydi."""
    limit = width_pt / (size_pt * SAFETY)
    if limit <= 0:
        return 10**6
    total = 0
    for paragraph in text.split("\n"):
        lines, current = 1, 0.0
        space = char_em(" ", bold)
        for word in paragraph.split():
            word_em = text_em(word, bold)
            if word_em > limit:  # juda uzun so'z — harflar bo'yicha bo'linadi
                if not allow_break:
                    return NO_FIT
                if current:
                    lines += 1
                pieces = math.ceil(word_em / limit)
                lines += pieces - 1
                current = word_em - (pieces - 1) * limit
                continue
            need = word_em if current == 0 else current + space + word_em
            if need <= limit:
                current = need
            else:
                lines += 1
                current = word_em
        total += lines
    return total


@dataclass(frozen=True)
class Fit:
    size: float
    fits: bool  # eng kichik o'lchamda ham sig'masa — False (chizuvchi qayd qiladi)


def text_height(
    paragraphs: list[str],
    width_pt: float,
    size: float,
    bold: bool,
    spacing: float,
    gap: float,
    allow_break: bool = True,
) -> float:
    lines = sum(line_count(text, width_pt, size, bold, allow_break) for text in paragraphs)
    if lines >= NO_FIT:
        return float("inf")
    return lines * size * spacing + max(len(paragraphs) - 1, 0) * size * gap


def fit(
    paragraphs: list[str],
    width_pt: float,
    height_pt: float,
    max_pt: float,
    min_pt: float,
    *,
    bold: bool = False,
    spacing: float = LINE,
    gap: float = PARAGRAPH_GAP,
) -> Fit:
    """`paragraphs` qutiga (`width_pt` × `height_pt`) sig'adigan eng katta o'lcham (pt).

    Avval so'zlarni bo'lmasdan qidiriladi; faqat eng kichik o'lchamda ham imkon bo'lmasa, uzun
    so'z harflar bo'yicha bo'linadi."""
    for allow_break in (False, True):
        size = max_pt
        while size >= min_pt - 1e-6:
            height = text_height(paragraphs, width_pt, size, bold, spacing, gap, allow_break)
            if height <= height_pt + TOLERANCE:
                return Fit(size, True)
            size -= STEP
    return Fit(min_pt, False)
