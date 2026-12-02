"""Prezentatsiya temalari. Ro'yxat frontend `features/presentations/themes/registry.ts`
bilan bir xil.

Yangi fan uchun: shu yerga kalit (va kerak bo'lsa fan slug'i), frontend'da bitta tema papkasi
(`public/themes/<id>/`) va bitta registry yozuvi."""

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
