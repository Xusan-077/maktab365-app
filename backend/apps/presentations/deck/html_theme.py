"""HTML renderer uchun tema: shablonning fon rasmlari va hisoblangan uslubi.

PPTX renderer bilan bir xil manba (`Backgrounds`, `resolve_styles`): titul va oddiy slayd foni
matnsiz slayd sifatida LibreOffice'da chiziladi (1920 × 1080 WebP), ranglar va shriftlar — xuddi
PPTX'dagidek. Har tur uchun xavfsiz hudud ichidagi fonning o'rtacha rangi (`surface`) ham
beriladi — brauzer matn kontrastini shunga qarab tekshiradi.
"""

import io
from dataclasses import asdict, dataclass

import pypdfium2 as pdfium
from pptx import Presentation as PptxFile

from ..pptx_render import RenderError
from .background import KINDS, Backgrounds, default_safe_area
from .render import resolve_styles
from .style import mean_color

WIDTH, HEIGHT = 1920, 1080
WEBP_QUALITY = 84
VERSION = 1  # tema tuzilishi o'zgarsa oshiriladi (frontend eski temani qayta so'ramaydi)


@dataclass
class ThemeImages:
    """Chiziladigan fon rasmlari (WebP) va tema (rasm kalitlarisiz)."""

    images: dict[str, bytes]
    theme: dict


def background_pptx(template: bytes, design: dict) -> tuple[bytes, dict]:
    """Ikki matnsiz slayd (titul, oddiy) va hisoblangan uslublar."""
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
    backgrounds.finish()
    out = io.BytesIO()
    prs.save(out)
    return out.getvalue(), {kind: asdict(style) for kind, style in styles.items()}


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
    pptx, styles = background_pptx(template, design)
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
    return ThemeImages(images, {"version": VERSION, **kinds})
