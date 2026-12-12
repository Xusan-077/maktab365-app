"""PDF beti → WebP rasmlar (480px preview, 1200px) va matn bo'laklarining joylashuvi.

Matn koordinatalari ko'rinadigan betga nisbatan 0..1, yuqori chapdan (`/Rotate` va CropBox
hisobga olingan): o'qish oynasi ular bilan rasm ustiga matn qatlami va qidiruv belgilarini chizadi.
"""

import io

import pypdfium2
from PIL import Image

WIDTHS = (480, 1200)
QUALITY = 70
# Bo'yi/eni chegarasi: g'ayrioddiy bet (masalan 10×14400 pt) xotirani to'ldirib yubormasin.
MAX_ASPECT = 4


def _encode(image: Image.Image) -> bytes:
    out = io.BytesIO()
    image.save(out, "WEBP", quality=QUALITY, method=4)
    return out.getvalue()


def _visible_point(x: float, y: float, rotation: int) -> tuple[float, float]:
    """Aylantirilmagan bet ulushi (pastki chapdan) → ko'rinadigan bet ulushi (yuqori chapdan)."""
    if rotation == 90:
        return y, x
    if rotation == 180:
        return 1 - x, y
    if rotation == 270:
        return 1 - y, 1 - x
    return x, 1 - y


def text_items(page: pypdfium2.PdfPage) -> list[list]:
    """`[matn, x, y, eni, bo'yi]` — pdfium'ning qator bo'laklari."""
    left, bottom, right, top = page.get_bbox()
    width, height, rotation = right - left, top - bottom, page.get_rotation()
    textpage = page.get_textpage()
    items = []
    try:
        for index in range(textpage.count_rects()):
            x0, y0, x1, y1 = textpage.get_rect(index)
            text = textpage.get_text_bounded(x0, y0, x1, y1).strip()
            if not text:
                continue
            ax, ay = _visible_point((x0 - left) / width, (y0 - bottom) / height, rotation)
            bx, by = _visible_point((x1 - left) / width, (y1 - bottom) / height, rotation)
            box = (min(ax, bx), min(ay, by), abs(bx - ax), abs(by - ay))
            items.append([text, *(round(value, 4) for value in box)])
    finally:
        textpage.close()
    return items


def aspect_of(document: pypdfium2.PdfDocument, index: int) -> float:
    width, height = document.get_page_size(index)
    return round(height / width, 4)


def render_page(
    document: pypdfium2.PdfDocument, index: int
) -> tuple[dict[int, bytes], list, float]:
    """Bitta bet: `{eni: WebP}`, matn bo'laklari va bo'yi/eni nisbati."""
    page = document[index]
    try:
        if not 1 / MAX_ASPECT <= aspect_of(document, index) <= MAX_ASPECT:
            raise ValueError(f"page shape out of range: {index + 1}")
        large = max(WIDTHS)
        image = page.render(scale=large / page.get_width()).to_pil().convert("RGB")
        if image.width != large:
            image = image.resize((large, round(image.height * large / image.width)))
        images = {large: _encode(image)}
        for width in WIDTHS:
            if width != large:
                size = (width, round(image.height * width / image.width))
                images[width] = _encode(image.resize(size, Image.Resampling.LANCZOS))
        return images, text_items(page), aspect_of(document, index)
    finally:
        page.close()
