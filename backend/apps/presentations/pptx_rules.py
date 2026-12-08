"""PPTX shablon qoidalari va yuklangan faylni tekshirish.

Shablon — `.pptx`: har slayd turi uchun Slide Master'da bitta maket (layout), maket nomi turning
o'zi (`title`, `plan`, …). Maket ichidagi matn joylari (placeholder) Selection Pane'dagi nom bilan
topiladi (`title`, `item_1` …). Nomlar katta-kichik harf va chetdagi bo'shliqlarsiz solishtiriladi.
Qoida hujjati: `docs/pptx-templates.md`.

Xatolar barqaror kodlar (`details.file`), matnni frontend i18n tanlaydi:
`layout_missing:content`, `invalid_file`, `unsafe_archive`, `file_too_large`.

Yangi tizim (`design`): shablon faqat fon beradi — `content` maketi (majburiy) va `title`
(ixtiyoriy), maket bo'lmasa shablon slaydlari (Canva). 8 ta maketli eski shablonlar (`legacy`)
eski yo'l bilan ishlayveradi (`pptx_render.py`).
"""

import io
import zipfile
from dataclasses import dataclass, field

from django.conf import settings
from lxml import etree
from pptx import Presentation as PptxFile
from pptx.oxml.ns import qn

from .deck_schemas import DECK_SLIDE_TYPES

ITEMS = tuple(f"item_{n}" for n in range(1, 5))
STATS = tuple(f"stat_{n}_{part}" for n in range(1, 5) for part in ("value", "label"))
OPTIONS = tuple(f"option_{n}" for n in range(1, 5))

# Maket → (majburiy, ixtiyoriy) matn joylari.
LAYOUT_RULES: dict[str, tuple[tuple[str, ...], tuple[str, ...]]] = {
    "title": (("title",), ("subtitle",)),
    "plan": (ITEMS, ("title",)),
    "definition": (("term", "text"), ()),
    "points": (("title", *ITEMS), ()),
    "facts": (("title", *STATS), ()),
    "table": (("title", "table"), ()),
    "quiz": (("question", *OPTIONS), ("answer",)),
    "summary": (ITEMS, ("title",)),
}
assert tuple(LAYOUT_RULES) == DECK_SLIDE_TYPES

PPTX_MIME = "application/vnd.openxmlformats-officedocument.presentationml.presentation"
# Zip bomb'ga qarshi: ochilgan hajm va fayllar soni chegarasi.
MAX_ARCHIVE_ENTRIES = 3000
MAX_UNPACKED_RATIO = 20

# Worker image'ida (`Dockerfile.worker`) bor shriftlar va LibreOffice metrik o'rinbosarlari bor
# keng tarqalgan nomlar. Boshqa shrift PDF'da o'xshashi bilan almashadi — admin ogohlantiriladi.
# Admin shablon sozlamasida tanlay oladigan shriftlar (serverda bor — PDF'da almashmaydi).
FONT_CHOICES = (
    "Arial", "Calibri", "Calibri Light", "Cambria", "Courier New",
    "Times New Roman", "Liberation Sans", "Liberation Serif", "Liberation Mono",
    "Carlito", "Caladea", "DejaVu Sans", "DejaVu Serif", "DejaVu Sans Mono",
    "Open Sans", "Roboto", "Roboto Condensed", "Lato", "Montserrat", "Inter",
    "Playfair Display",
)  # fmt: skip
SERVER_FONTS = frozenset(name.lower() for name in (*FONT_CHOICES, "Symbol", "Wingdings"))


# Yuklangan fayl XML'i uchun: entity'lar ochilmaydi, DTD va tarmoq yo'q (XXE / «billion laughs»).
SAFE_XML_PARSER = etree.XMLParser(
    resolve_entities=False, no_network=True, load_dtd=False, huge_tree=False
)


def parse_part_xml(blob: bytes):
    """Shablon qismining XML'i (python-pptx o'qimaydigan, masalan tema) — xavfsiz parser bilan."""
    if b"<!DOCTYPE" in blob[:4096].upper() or b"<!ENTITY" in blob.upper():
        raise ValueError("dtd_not_allowed")
    return etree.fromstring(blob, parser=SAFE_XML_PARSER)


def norm(name: str) -> str:
    return (name or "").strip().lower()


@dataclass
class TemplateReport:
    errors: list[str] = field(default_factory=list)
    # Maket → topilgan joylar (frontend kartada ko'rsatadi).
    layouts: dict[str, list[str]] = field(default_factory=dict)
    fonts: list[str] = field(default_factory=list)
    missing_fonts: list[str] = field(default_factory=list)
    slide_size: tuple[int, int] = (0, 0)
    # `legacy` — 8 ta maket; `design` — `content` maketi yoki shablon slaydlari (Canva).
    kind: str = "legacy"
    design: dict = field(default_factory=dict)


def layouts_by_type(prs) -> dict:
    """Nomi slayd turiga mos birinchi maket (barcha Slide Master'lar bo'yicha)."""
    found: dict = {}
    for master in prs.slide_masters:
        for layout in master.slide_layouts:
            key = norm(layout.name)
            if key in LAYOUT_RULES and key not in found:
                found[key] = layout
    return found


def placeholders_by_name(layout) -> dict:
    found: dict = {}
    for placeholder in layout.placeholders:
        found.setdefault(norm(placeholder.name), placeholder)
    return found


def _fonts(prs) -> list[str]:
    names: set[str] = set()
    parts = []
    for master in prs.slide_masters:
        parts.append(master.part)
        parts.extend(layout.part for layout in master.slide_layouts)
        theme = next(
            (
                rel.target_part
                for rel in master.part.rels.values()
                if rel.reltype.endswith("/theme")
            ),
            None,
        )
        if theme is not None:
            root = parse_part_xml(theme.blob)
            for tag in ("a:majorFont", "a:minorFont"):
                for latin in root.iter(qn(tag)):
                    face = latin.find(qn("a:latin"))
                    if face is not None and face.get("typeface"):
                        names.add(face.get("typeface"))
    for part in parts:
        for latin in part._element.iter(qn("a:latin")):
            face = latin.get("typeface", "")
            if face and not face.startswith("+"):
                names.add(face)
    return sorted(names)


def _check_archive(data: bytes) -> bool:
    try:
        with zipfile.ZipFile(io.BytesIO(data)) as archive:
            entries = archive.infolist()
    except zipfile.BadZipFile:
        return False
    unpacked = sum(entry.file_size for entry in entries)
    return len(entries) <= MAX_ARCHIVE_ENTRIES and unpacked <= len(data) * MAX_UNPACKED_RATIO + (
        50 * 1024 * 1024
    )


def inspect_template(data: bytes) -> TemplateReport:
    """Shablonni tekshiradi va turini aniqlaydi (`legacy` yoki `design`, `_classify`)."""
    report = TemplateReport()
    if len(data) > settings.PPTX_TEMPLATE_MAX_BYTES:
        report.errors.append("file_too_large")
        return report
    if not data.startswith(b"PK"):
        report.errors.append("invalid_file")
        return report
    if not _check_archive(data):
        report.errors.append("unsafe_archive")
        return report
    try:
        prs = PptxFile(io.BytesIO(data))
    except Exception:  # noqa: BLE001 — python-pptx turli xato beradi; mijozga bitta kod
        report.errors.append("invalid_file")
        return report

    report.slide_size = (prs.slide_width or 0, prs.slide_height or 0)
    try:
        report.fonts = _fonts(prs)
    except (ValueError, etree.XMLSyntaxError):  # DTD/entity yoki buzilgan tema XML'i
        report.errors.append("invalid_file")
        return report
    report.missing_fonts = [name for name in report.fonts if norm(name) not in SERVER_FONTS]
    _classify(prs, report)
    return report


def _legacy_errors(prs, report: TemplateReport) -> list[str]:
    errors: list[str] = []
    layouts = layouts_by_type(prs)
    for kind, (required, optional) in LAYOUT_RULES.items():
        layout = layouts.get(kind)
        if layout is None:
            errors.append(f"layout_missing:{kind}")
            continue
        names = placeholders_by_name(layout)
        report.layouts[kind] = [name for name in (*required, *optional) if name in names]
        errors.extend(
            f"placeholder_missing:{kind}:{name}" for name in required if name not in names
        )
    return errors


def _classify(prs, report: TemplateReport) -> None:
    """Shablon turi:
    - `content` maketi bor — `design` (maketlar);
    - 8 ta eski maketdan kamida bittasi bor — `legacy` (yetishmagan maket va joylar xato bo'ladi);
    - eski maketlar umuman yo'q, slaydlar bor — `design` (Canva: slaydlar fon bo'ladi);
    - hech biri yo'q — `layout_missing:content`."""
    from .deck.background import CONTENT, find_layout
    from .deck.settings import guess

    if find_layout(prs, CONTENT) is not None:
        mode = "layouts"
    elif any(kind in layouts_by_type(prs) for kind in LAYOUT_RULES):
        report.kind = "legacy"
        report.errors.extend(_legacy_errors(prs, report))
        return
    elif len(prs.slides):
        mode = "slides"
    else:
        report.layouts = {}
        report.errors.append("layout_missing:content")
        return
    report.layouts = {}
    report.kind = "design"
    try:
        report.design = guess(prs, mode)
    except (LookupError, ValueError):
        report.errors.append("invalid_file")
