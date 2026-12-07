"""Type'lar uchun umumiy bloklar: raqamli kartalar, ro'yxatli karta, raqamli qatorlar, rasm,
formula maydoni. Har biri bo'sh karta qoldirmaydi va matnni sig'diradi (`fit_pt`).
"""

import math
import random
from typing import Annotated

from pydantic import AfterValidator, Field, StringConstraints
from pydantic_core import PydanticCustomError

from ..canvas import Canvas, Overflow
from ..formula import formula_error
from ..geometry import Box, centered_offset
from ..style import readable_on
from ..text import SAFETY as fitting_safety
from . import Strict, text

# --- Schema qismlari ---

ASSET_PATTERN = r"^images/[a-z0-9-]{1,60}\.(jpg|jpeg|png|webp)$"  # `admin/uploads/` nomi


class ImageRef(Strict):
    """Rasm joyi: `description` — admin uchun tavsif (qanday rasm kerak), `asset_id` — yuklangan
    rasm kaliti (`POST admin/uploads/` kind=image javobidagi `path`); yuklanmagan — null."""

    description: text(200)
    asset_id: Annotated[str, StringConstraints(pattern=ASSET_PATTERN)] | None = None


def _check_formula(value: str) -> str:
    code = formula_error(value)
    if code:
        raise PydanticCustomError(code, "LaTeX formula noto'g'ri")
    return value


def latex(max_length: int):
    """LaTeX formula (`$` siz): tekshiruvda mathtext bilan o'qiladi, xato — `invalid_formula`."""
    return Annotated[
        str,
        StringConstraints(strip_whitespace=True, min_length=1, max_length=max_length),
        AfterValidator(_check_formula),
        Field(examples=[r"E = mc^2"]),
    ]


def length_mismatch(message: str = "Uzunliklar mos emas"):
    return PydanticCustomError("length_mismatch", message)


# --- Chizish ---

GAP = 0.025
PAD = 0.028
BADGE = 0.07


def badge(ctx: Canvas, box: Box, label: str, color: str | None = None) -> None:
    color = color or ctx.style.accent
    ctx.circle(box, color)
    ctx.text(
        box, label, max_pt=18, min_pt=9, bold=True, color=readable_on(color), align="center",
        anchor="middle",
    )  # fmt: skip


def cards(
    ctx: Canvas,
    body: Box,
    items: list[dict],
    cols: int,
    *,
    numbered: bool = True,
    text_max: float = 22,
    gap: float = GAP,
    labels: list[str] | None = None,
) -> list[Box]:
    """Kartalar to'ri: raqam (ixtiyoriy), sarlavha, matn. Karta bo'yi eng uzun matnga yetarli,
    kam bo'lsa oxirgi qator markazda (bo'sh katak qolmaydi)."""
    style = ctx.style
    cols = max(1, min(cols, len(items)))
    rows = math.ceil(len(items) / cols)
    cells = ctx.grid(body, len(items), cols, gap=gap)
    titles = [item["title"] for item in items]

    def inner(cell: Box) -> Box:
        return cell.shrink(PAD / ctx.aspect, PAD)

    # Tor kartada sarlavha raqam ostiga tushadi (yonida so'z bo'linib ketardi).
    stacked = numbered and ctx.width_in(inner(cells[0])) / ctx.scale < 1.9
    offset = BADGE + 0.012 if stacked else 0.0

    def title_box(cell: Box, height: float) -> Box:
        box = inner(cell)
        if stacked:
            return Box(box.x, box.y + offset, box.w, height)
        if numbered:
            badge_box = ctx.square(Box(box.x, box.y, box.w, BADGE), BADGE)
            gap = 0.012 / ctx.aspect
            return Box(badge_box.right + gap, box.y, box.right - badge_box.right - gap, height)
        return Box(box.x, box.y, box.w, height)

    head = BADGE if numbered and not stacked else 0.06
    title_pt = ctx.fit_pt(
        [(title_box(cell, max(head, 0.13)), t) for cell, t in zip(cells, titles, strict=True)],
        max_pt=24, min_pt=13, bold=True,
    )  # fmt: skip
    while True:
        title_h = max(
            head if numbered and not stacked else 0,
            max(ctx.height_of(title_box(cell, 1), t, title_pt, bold=True)
                for cell, t in zip(cells, titles, strict=True)),
        )  # fmt: skip
        text_top = offset + title_h + 0.015

        def text_box(cell: Box, top: float = text_top) -> Box:
            box = inner(cell)
            return box.below(box.y + top)

        pairs = [(text_box(cell), item["text"]) for cell, item in zip(cells, items, strict=True)]
        text_pt = ctx.fit_pt(pairs, max_pt=text_max, min_pt=12)
        fits = all(ctx.fits(b, t, text_pt) for b, t in pairs)
        if (fits and text_pt <= title_pt) or title_pt <= 13:
            break
        title_pt -= 0.5

    need = max(ctx.height_of(b, t, text_pt) for b, t in pairs)
    card_h = min(cells[0].h, 2 * PAD + text_top + need + 0.01)
    block = rows * card_h + (rows - 1) * gap
    top = body.y + centered_offset(body.h, block)
    cells = ctx.grid(Box(body.x, top, body.w, block), len(items), cols, gap=gap)
    for number, (item, cell) in enumerate(zip(items, cells, strict=True), start=1):
        ctx.card(cell)
        box = inner(cell)
        if numbered:
            label = labels[number - 1] if labels else str(number)
            badge(ctx, ctx.square(Box(box.x, box.y, box.w, BADGE), BADGE), label)
        ctx.text(
            title_box(cell, title_h), item["title"], max_pt=title_pt, min_pt=title_pt,
            heading=True, color=style.card_text,
            anchor="middle" if numbered and not stacked else "top",
        )  # fmt: skip
        ctx.text(
            text_box(cell), item["text"], max_pt=text_pt, min_pt=text_pt, color=style.card_muted
        )
    return cells


def columns_for(ctx: Canvas, body: Box, count: int, wide: float = 2.2) -> int:
    """Keng hududda bir qator, torida 2 ustun (juda torida — 1)."""
    if count <= 1:
        return 1
    ratio = ctx.width_in(body) / max(ctx.height_in(body), 0.01)
    if ratio >= wide:
        return count
    return 2 if ratio >= 1.1 else 1


def arrows_between(ctx: Canvas, cells: list[Box], color: str | None = None) -> None:
    """Bir qatordagi qo'shni kartalar orasiga kichik strelka (jarayon)."""
    color = color or ctx.style.accent
    for left, right in zip(cells, cells[1:], strict=False):
        if abs(left.y - right.y) > 1e-6 or right.x <= left.right:
            continue
        gap = right.x - left.right
        size = min(0.04, gap * ctx.aspect * 0.9)
        width = size / ctx.aspect
        mid_y = left.y + left.h / 2
        ctx.arrow(Box(left.right + (gap - width) / 2, mid_y - size / 2, width, size), color)


def table(
    ctx: Canvas,
    box: Box,
    columns: list[str],
    rows: list[list[str]],
    *,
    max_pt: float = 24,
    widths: list[float] | None = None,
):
    """PowerPoint'ning o'z jadvali: sarlavha qatori accent rangda, qolgani karta rangida.
    Shrift barcha kataklarga sig'adigan umumiy o'lchamda."""
    style = ctx.style
    count = len(rows) + 1
    widths = widths or [1 / len(columns)] * len(columns)
    pad = 0.012
    row_h = box.h / count

    def cell_boxes(row_height: float) -> list[tuple[Box, str]]:
        out = []
        for values in [columns, *rows]:
            for share, value in zip(widths, values, strict=True):
                out.append((Box(0, 0, box.w * share - 2 * pad / ctx.aspect,
                                row_height - 2 * pad), value))  # fmt: skip
        return out

    size = ctx.fit_pt(cell_boxes(row_h), max_pt=max_pt, min_pt=11)

    def needs(pt: float) -> list[float]:
        # Qator bo'yi — eng ko'p qatorli katakka yetarli (LibreOffice qatorni o'zi cho'zadi,
        # shuning uchun jami bo'y hududdan oshmasligi shart).
        # `height_of` matn ramkasi chekkalarini (inset) qo'shadi — katakda ular yo'q, o'rniga
        # `pad` margin: enga qaytarib qo'shiladi, bo'ydan ayiriladi.
        inset_w, inset_h = 2 * ctx._inset() / ctx.width, 2 * ctx._inset() / ctx.height
        return [
            max(
                (ctx.height_of(Box(0, 0, box.w * share - 2 * pad / ctx.aspect + inset_w, 1),
                               value, pt, bold=index == 0) - inset_h) * fitting_safety
                for share, value in zip(widths, values, strict=True)
            )
            + pad
            for index, values in enumerate([columns, *rows])
        ]  # fmt: skip

    need = needs(size)
    while sum(need) > box.h and size > 11:
        size = max(11, size - 0.5)
        need = needs(size)
    if sum(need) > box.h:
        ctx.overflows.append(Overflow(" ".join(columns)[:60], size))
    head_size = size
    total = sum(need)
    # Sig'masa — siqiladi; joy ko'p bo'lsa qatorlar 1.6 baravargacha cho'ziladi (jadval to'laroq).
    heights = [h * min(1.6, box.h / total) for h in need]
    height = sum(heights)
    top = box.y + centered_offset(box.h, height, 0.2)
    shape = ctx.slide.shapes.add_table(
        count, len(columns), *ctx._emu(Box(box.x, top, box.w, height))
    )
    grid = shape.table
    grid.first_row = True
    grid.horz_banding = False
    for index, share in enumerate(widths):
        grid.columns[index].width = int(box.w * share * ctx.width)
    for index, value in enumerate(heights):
        grid.rows[index].height = int(value * ctx.height)
    inset = int(pad * ctx.height)
    for r, values in enumerate([columns, *rows]):
        for c, value in enumerate(values):
            cell = grid.cell(r, c)
            cell.margin_left = cell.margin_right = inset
            cell.margin_top = cell.margin_bottom = inset // 2
            cell.fill.solid()
            from pptx.dml.color import RGBColor
            from pptx.util import Pt

            fill = style.accent if r == 0 else (style.card if r % 2 else _zebra(style))
            cell.fill.fore_color.rgb = RGBColor.from_string(fill)
            frame = cell.text_frame
            frame.word_wrap = True
            paragraph = frame.paragraphs[0]
            run = paragraph.add_run()
            run.text = value
            run.font.size = Pt(ctx.pt(head_size if r == 0 else size))
            run.font.bold = r == 0
            run.font.name = style.heading_font if r == 0 else style.body_font
            color = readable_on(style.accent) if r == 0 else style.card_text
            run.font.color.rgb = RGBColor.from_string(color)
    return shape


def _zebra(style) -> str:
    from ..style import mix

    return mix(style.card, style.accent, 0.08)


def list_card(
    ctx: Canvas,
    box: Box,
    items: list[str],
    *,
    title: str | None = None,
    color: str | None = None,
    bullet: str = "•",
    max_pt: float = 20,
    size: float | None = None,
    header_h: float | None = None,
) -> None:
    """Sarlavhali (rangli tasma) yoki sarlavhasiz ro'yxatli karta."""
    style = ctx.style
    body = box
    if title:
        color = color or style.accent
        header_h = header_h or min(0.11, box.h * 0.22)
        header = Box(box.x, box.y, box.w, header_h)
        ctx.card(header, color, radius=0.05)
        ctx.text(
            header.shrink(0.015 / ctx.aspect, 0.01), title, max_pt=22, min_pt=13, heading=True,
            color=readable_on(color), align="center", anchor="middle",
        )  # fmt: skip
        body = box.below(header.bottom + 0.012)
    ctx.card(body)
    inner = list_inner(ctx, body)
    pt = size if size is not None else max_pt
    ctx.text(inner, items, max_pt=pt, min_pt=12 if size is None else pt,
             color=style.card_text, bullet=bullet)  # fmt: skip


def list_row(ctx: Canvas, boxes: list[Box], specs: list[dict], *, max_pt: float = 20) -> None:
    """Yonma-yon ro'yxatli kartalar (`specs`: items, title?, color?, bullet?): shrift umumiy,
    bo'yi eng uzun ro'yxatga yetarli (pastda bo'sh karta qolmaydi), blok vertikal markazda."""
    full = boxes[0].h
    titled = [bool(spec.get("title")) for spec in specs]
    pairs = [(header_body(b, t), s["items"]) for b, t, s in zip(boxes, titled, specs, strict=True)]
    size = list_sizes(ctx, pairs, max_pt=max_pt)
    header_h = min(0.11, full * 0.22)

    def fits(height: float) -> bool:
        for box, has_title, spec in zip(boxes, titled, specs, strict=True):
            top = box.y + (header_h + 0.012 if has_title else 0)
            inner = list_inner(ctx, Box(box.x, top, box.w, box.y + height - top))
            if not ctx.fits(inner, spec["items"], size, bullet=True):
                return False
        return True

    height = full * 0.3
    while height < full and not fits(height):
        height = min(full, height + 0.01)
    offset = centered_offset(full, height)
    for box, spec in zip(boxes, specs, strict=True):
        list_card(
            ctx, Box(box.x, box.y + offset, box.w, height), spec["items"], title=spec.get("title"),
            color=spec.get("color"), bullet=spec.get("bullet", "•"), size=size, header_h=header_h,
        )  # fmt: skip


def list_inner(ctx: Canvas, box: Box) -> Box:
    return box.shrink(0.025 / ctx.aspect, 0.028)


def list_sizes(ctx: Canvas, boxes: list[tuple[Box, list[str]]], max_pt: float = 20) -> float:
    """Yonma-yon ro'yxatli kartalar uchun umumiy shrift (sarlavha tasmasi ayirilgan holda)."""
    return ctx.fit_pt(
        [(list_inner(ctx, box), items) for box, items in boxes], max_pt=max_pt, min_pt=12,
        bullet=True,
    )  # fmt: skip


def header_body(box: Box, with_title: bool) -> Box:
    """`list_card` ichidagi ro'yxat qutisi (sarlavha tasmasidan keyin)."""
    if not with_title:
        return box
    header_h = min(0.11, box.h * 0.22)
    return box.below(box.y + header_h + 0.012)


def numbered_rows(
    ctx: Canvas,
    body: Box,
    items: list[str],
    *,
    labels: list[str] | None = None,
    max_pt: float = 24,
    max_row: float = 0.16,
    badge_color: str | None = None,
) -> None:
    """Har band alohida qatorda: chapda raqam (yoki `labels`), o'ngda matn."""
    count = len(items)
    gap = 0.02 if count > 5 else 0.022
    height = min((body.h - gap * (count - 1)) / count, max_row)
    block = count * height + (count - 1) * gap
    top = body.y + centered_offset(body.h, block, 0.2)
    boxes = [Box(body.x, top + i * (height + gap), body.w, height) for i in range(count)]

    def parts(box: Box) -> tuple[Box, Box]:
        pad_y = min(0.02, box.h * 0.12)
        inner = box.shrink(0.025 / ctx.aspect, pad_y)
        mark = ctx.square(inner, min(inner.h, 0.065))
        gap_x = 0.02 / ctx.aspect
        txt = Box(mark.right + gap_x, box.y + 0.004, inner.right - mark.right - gap_x,
                  box.h - 0.008)  # fmt: skip
        return mark, txt

    split = [parts(box) for box in boxes]
    size = ctx.fit_pt([(p[1], item) for p, item in zip(split, items, strict=True)],
                      max_pt=max_pt, min_pt=12)  # fmt: skip
    for index, (item, box, (mark, txt)) in enumerate(zip(items, boxes, split, strict=True)):
        ctx.card(box)
        badge(ctx, mark, labels[index] if labels else str(index + 1), badge_color)
        ctx.text(txt, item, max_pt=size, min_pt=size, color=ctx.style.card_text, anchor="middle")


def image_slot(ctx: Canvas, box: Box, image: dict | None, *, fit: str = "cover") -> bool:
    """Rasm yuklangan bo'lsa chizadi (`True`); bo'lmasa hech narsa qilmaydi — chaqiruvchi
    matnni kengaytiradi."""
    data = ctx.image_data(image)
    if data is None:
        return False
    try:
        ctx.picture(box, data, fit=fit)
    except Exception:  # noqa: BLE001 — buzilgan rasm: joy matnga beriladi
        return False
    return True


def placeholder(ctx: Canvas, box: Box, image: dict) -> None:
    """Rasmsiz ko'rinishda rasm o'rni (faqat rasmning o'zi bo'lgan type'larda): tavsif bilan.
    Bu faqat eslatma — kichik joyda tavsif qisqartiriladi («…»), sig'masligi xato emas."""
    from ..style import mix

    ctx.card(box, mix(ctx.style.card, ctx.style.accent, 0.1))
    inner = box.shrink(min(0.04, box.w * 0.08) / ctx.aspect, min(0.04, box.h * 0.1))
    label = image.get("description", "")
    while len(label) > 12 and not ctx.fits(inner, label, 12):
        label = label[: int(len(label) * 0.85)].rstrip() + "…"
        label = label.replace("……", "…")
    ctx.text(inner, label, max_pt=20, min_pt=12, color=ctx.style.card_muted, align="center",
             anchor="middle")  # fmt: skip


def shuffled(items: list, seed: str) -> list[int]:
    """Barqaror aralashtirish (har chizishda bir xil): indekslar tartibi."""
    order = list(range(len(items)))
    rng = random.Random(seed)  # noqa: S311 — kriptografiya emas, barqaror tartib
    for _ in range(5):
        rng.shuffle(order)
        if len(order) < 2 or order != sorted(order):
            break
    return order


LETTERS = "ABCDEFGH"
