"""Prezentatsiya temalari. Ro'yxat frontend `src/lib/presentations/themes.ts`
bilan bir xil.

Yangi fan uchun: shu yerga kalit (va kerak bo'lsa fan slug'i), frontend'da `themes.ts` ga
yozuv va `components/presentations/deck.css` ga bitta tema bloki."""

THEMES: tuple[str, ...] = ("math", "bio", "tarix", "geo", "default")
DEFAULT_THEME = "default"

# Fan slug'i → tema. Ro'yxatda yo'q fan `default` temani oladi.
SUBJECT_THEMES: dict[str, str] = {
    "matematika": "math",
    "algebra": "math",
    "geometriya": "math",
    "fizika": "math",
    "informatika": "math",
    "biologiya": "bio",
    "tabiiy-fan": "bio",
    "kimyo": "bio",
    "tarix": "tarix",
    "geografiya": "geo",
}


def subject_theme(subject_slug: str | None) -> str:
    return SUBJECT_THEMES.get(subject_slug or "", DEFAULT_THEME)
