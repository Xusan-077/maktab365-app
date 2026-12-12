"""PDF betini WebP (480/1200) va matn koordinatalariga aylantirish."""

import io

import pypdfium2
import pytest
from PIL import Image
from pypdf import PdfWriter
from pypdf.generic import (
    ArrayObject,
    DecodedStreamObject,
    DictionaryObject,
    FloatObject,
    NameObject,
    NumberObject,
)

from apps.content import page_render


def text_pdf(text="Kvadrat tenglama", pages=1, rotate=0, crop=None) -> bytes:
    """600×800 sahifa, matn yuqori chapda (PDF koordinatasida x=60, y=740)."""
    writer = PdfWriter()
    font = writer._add_object(
        DictionaryObject(
            {
                NameObject("/Type"): NameObject("/Font"),
                NameObject("/Subtype"): NameObject("/Type1"),
                NameObject("/BaseFont"): NameObject("/Helvetica"),
            }
        )
    )
    for _ in range(pages):
        page = writer.add_blank_page(width=600, height=800)
        if rotate:
            page[NameObject("/Rotate")] = NumberObject(rotate)
        if crop:
            page[NameObject("/CropBox")] = ArrayObject([FloatObject(v) for v in crop])
        page[NameObject("/Resources")] = DictionaryObject(
            {NameObject("/Font"): DictionaryObject({NameObject("/F1"): font})}
        )
        if text:
            stream = DecodedStreamObject()
            stream.set_data(f"BT /F1 24 Tf 60 740 Td ({text}) Tj ET".encode("ascii"))
            page[NameObject("/Contents")] = writer._add_object(stream)
    out = io.BytesIO()
    writer.write(out)
    return out.getvalue()


def rendered(data: bytes):
    document = pypdfium2.PdfDocument(data)
    try:
        return page_render.render_page(document, 0)
    finally:
        document.close()


def test_render_sizes_and_format():
    images, _, aspect = rendered(text_pdf())

    assert aspect == pytest.approx(800 / 600, abs=0.001)
    for width in page_render.WIDTHS:
        image = Image.open(io.BytesIO(images[width]))
        assert image.format == "WEBP"
        assert image.width == width
        assert image.height == pytest.approx(width * 800 / 600, abs=2)


def test_text_items_position():
    _, items, _ = rendered(text_pdf())

    assert " ".join(item[0] for item in items) == "Kvadrat tenglama"
    _, x, y, w, h = items[0]
    assert x == pytest.approx(60 / 600, abs=0.02)
    assert y < 0.1 and 0 < h < 0.05 and 0 < w < 0.7


# /Rotate 90: chap yuqoridagi nuqta o'ng yuqoriga; 180: o'ng pastga; 270: chap pastga.
@pytest.mark.parametrize(
    "rotate,right,bottom", [(90, True, False), (180, True, True), (270, False, True)]
)
def test_text_items_rotated_page(rotate, right, bottom):
    _, items, _ = rendered(text_pdf(rotate=rotate))

    _, x, y, w, h = items[0]
    assert x >= 0 and x + w <= 1.001 and y >= 0 and y + h <= 1.001
    assert (x + w / 2 > 0.5) is right
    assert (y + h / 2 > 0.5) is bottom


def test_text_items_cropped_page():
    _, items, aspect = rendered(text_pdf(crop=(30, 400, 330, 780)))

    assert aspect == pytest.approx(380 / 300, abs=0.001)
    _, x, y, _, _ = items[0]
    assert x == pytest.approx((60 - 30) / 300, abs=0.03)
    assert y == pytest.approx((780 - 760) / 380, abs=0.05)


def test_scanned_page_has_no_items():
    _, items, _ = rendered(text_pdf(text=""))

    assert items == []


def test_extreme_page_shape_is_refused_before_rendering():
    """10×14400 pt bet 1200px enida ~2 gigapiksel bo'lar edi: chizilmaydi (kitob `failed`)."""
    document = pypdfium2.PdfDocument.new()
    document.new_page(10, 14400)

    with pytest.raises(ValueError, match="page shape"):
        page_render.render_page(document, 0)
