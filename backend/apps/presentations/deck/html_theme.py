"""HTML renderer uchun tema: shablonning fon rasmlari va hisoblangan uslubi.

PPTX renderer bilan bir xil manba (`Backgrounds`, `resolve_styles`): titul va oddiy slayd foni
matnsiz slayd sifatida LibreOffice'da chiziladi (1920 × 1080 WebP), ranglar va shriftlar — xuddi
PPTX'dagidek. Har tur uchun xavfsiz hudud ichidagi fonning o'rtacha rangi (`surface`) ham
beriladi — brauzer matn kontrastini shunga qarab tekshiradi.
"""

import io
from collections.abc import Callable
from dataclasses import asdict, dataclass

import pypdfium2 as pdfium
from pptx import Presentation as PptxFile

from ..pptx_render import RenderError
from .background import CONTENT, KINDS, Backgrounds, default_safe_area
from .render import resolve_styles
from .style import mean_color

WIDTH, HEIGHT = 1920, 1080
MAX_EXTRAS = 10  # titul va oddiy slayddan tashqari shablon fonlari (`slides` rejimi)
WEBP_QUALITY = 84
# Shu sozlamalar fon rasmini o'zgartiradi (LibreOffice kerak); qolganlari — faqat uslub.
BACKGROUND_KEYS = ("mode", "title_slide", "content_slide")
VERSION = 1  # tema tuzilishi o'zgarsa oshiriladi (frontend eski temani qayta so'ramaydi)


@dataclass
class ThemeImages:
    """Chiziladigan fon rasmlari (WebP) va tema (rasm kalitlarisiz)."""

    images: dict[str, bytes]
    theme: dict


def background_pptx(template: bytes, design: dict) -> tuple[bytes, dict, list[tuple[str, int]]]:
    """Matnsiz slaydlar: titul, oddiy va (`slides` rejimida) shablonning boshqa fonlari; hisoblangan
    uslublar va qo'shimcha fonlar `[(id, slayd raqami)]`."""
    try:
        prs = PptxFile(io.BytesIO(template))
    except Exception as exc:  # noqa: BLE001
        raise RenderError("invalid_template") from exc
    try:
        backgrounds = Backgrounds(prs, design)
    except LookupError as exc:
        raise RenderError(str(exc)) from exc
    styles = resolve_styles(prs, backgrounds, design)
    for kind in KINDS:
        backgrounds.new_slide(kind)
    extras = backgrounds.extras(MAX_EXTRAS)
    for _id, _number, source in extras:
        backgrounds.add_slide(source)
    backgrounds.finish()
    out = io.BytesIO()
    prs.save(out)
    return (
        out.getvalue(),
        {kind: asdict(style) for kind, style in styles.items()},
        [(extra_id, number) for extra_id, number, _source in extras],
    )


def _pages(pdf: bytes) -> list:
    document = pdfium.PdfDocument(pdf)
    try:
        images = []
        for page in document:
            image = page.render(scale=WIDTH / page.get_width()).to_pil().convert("RGB")
            images.append(image.resize((WIDTH, HEIGHT)) if image.size != (WIDTH, HEIGHT) else image)
        return images
    finally:
        document.close()


def _surface(image, safe: dict) -> str:
    """Xavfsiz hudud ichidagi o'rtacha rang (matn shu ustida turadi)."""
    safe = {**default_safe_area(), **(safe or {})}
    box = (
        round(WIDTH * safe["left"] / 100),
        round(HEIGHT * safe["top"] / 100),
        round(WIDTH * (1 - safe["right"] / 100)),
        round(HEIGHT * (1 - safe["bottom"] / 100)),
    )
    return mean_color(image.crop(box))


def build(template: bytes, design: dict, to_pdf) -> ThemeImages:
    """`to_pdf` — `.pptx` → PDF (`pptx_convert.to_pdf`; testlarda soxta)."""
    pptx, styles, extra_ids = background_pptx(template, design)
    pages = _pages(to_pdf(pptx))
    if len(pages) < len(KINDS):
        raise RenderError("render_failed")
    images: dict[str, bytes] = {}
    kinds: dict[str, dict] = {}
    for kind, image in zip(KINDS, pages, strict=False):
        out = io.BytesIO()
        image.save(out, "WEBP", quality=WEBP_QUALITY)
        images[kind] = out.getvalue()
        safe = (design.get("safe_area") or {}).get(kind) or default_safe_area()
        kinds[kind] = {
            "style": styles[kind],
            "safe_area": safe,
            "surface": _surface(image, safe),
        }
    extras = []
    safe = (design.get("safe_area") or {}).get(CONTENT) or default_safe_area()
    for (extra_id, number), image in zip(extra_ids, pages[len(KINDS) :], strict=False):
        out = io.BytesIO()
        image.save(out, "WEBP", quality=WEBP_QUALITY)
        images[extra_id] = out.getvalue()
        extras.append({"id": extra_id, "number": number, "surface": _surface(image, safe)})
    theme = {"version": VERSION, "source": background_source(design), **kinds}
    if extras:
        theme["extras"] = extras
    return ThemeImages(images, theme)


def background_source(design: dict) -> dict:
    """Fon rasmlari qaysi sozlamadan chizilgani (temada saqlanadi)."""
    return {key: design.get(key) for key in BACKGROUND_KEYS}


def same_backgrounds(before: dict, after: dict) -> bool:
    return background_source(before) == background_source(after)


def styles(template: bytes, design: dict) -> dict[str, dict]:
    """Faqat uslub (ranglar, shriftlar) — LibreOffice'siz, tez."""
    try:
        prs = PptxFile(io.BytesIO(template))
        backgrounds = Backgrounds(prs, design)
    except LookupError as exc:
        raise RenderError(str(exc)) from exc
    except Exception as exc:  # noqa: BLE001
        raise RenderError("invalid_template") from exc
    return {kind: asdict(style) for kind, style in resolve_styles(prs, backgrounds, design).items()}


def restyle(theme: dict, template: bytes, design: dict, image: Callable[[str], bytes]) -> dict:
    """Mavjud fon rasmlari bilan yangi sozlama temasi: uslub, xavfsiz hudud va `surface` qayta
    hisoblanadi, fon kalitlari o'zgarmaydi. `image` — fon kaliti → WebP baytlari. Fonlar boshqa
    sozlamadan chizilgan bo'lsa — `LookupError`."""
    from PIL import Image

    source = theme.get("source")
    if source is not None and source != background_source(design):
        raise LookupError("background_changed")

    computed = styles(template, design)
    result = {"version": VERSION, "source": background_source(design)}
    for kind in KINDS:
        part = theme[kind]
        safe = (design.get("safe_area") or {}).get(kind) or default_safe_area()
        picture = Image.open(io.BytesIO(image(part["background"]))).convert("RGB")
        if picture.size != (WIDTH, HEIGHT):
            picture = picture.resize((WIDTH, HEIGHT))
        result[kind] = {
            "style": computed[kind],
            "safe_area": safe,
            "surface": _surface(picture, safe),
            "background": part["background"],
        }
    extras = []
    content_safe = (design.get("safe_area") or {}).get(CONTENT) or default_safe_area()
    for extra in theme.get("extras") or []:
        picture = Image.open(io.BytesIO(image(extra["background"]))).convert("RGB")
        if picture.size != (WIDTH, HEIGHT):
            picture = picture.resize((WIDTH, HEIGHT))
        extras.append({**extra, "surface": _surface(picture, content_safe)})
    if extras:
        result["extras"] = extras
    return result
