"""Bitta slaydga chizish: matn, karta, doira, chiziq. Koordinatalar — `Box` (slayd ulushida).

Shrift o'lchamlari 7.5" balandlikdagi slayd uchun yoziladi va haqiqiy slayd bo'yiga
moslashtiriladi (`scale`): Canva'ning 11.25" slaydida ham matn ulushi bir xil ko'rinadi.
"""

import io
import re
from collections.abc import Callable
from dataclasses import dataclass, field

from lxml import etree
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_CONNECTOR, MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, MSO_AUTO_SIZE, PP_ALIGN
from pptx.oxml.ns import qn
from pptx.util import Emu, Pt

from . import text as fitting
from . import typography as typo
from .formula import render_formula
from .geometry import Box, column, grid, row
from .style import Style, contrast, mix

REFERENCE_HEIGHT_IN = typo.REFERENCE_HEIGHT_IN
ALIGN = {"left": PP_ALIGN.LEFT, "center": PP_ALIGN.CENTER, "right": PP_ALIGN.RIGHT}
ANCHOR = {"top": MSO_ANCHOR.TOP, "middle": MSO_ANCHOR.MIDDLE, "bottom": MSO_ANCHOR.BOTTOM}
INSET = 0.06  # matn ramkasi ichki chekkasi (dyuym, `scale` bilan)
BULLET_EM = 1.1  # xatboshi belgisi uchun chap chekka (o'lchamga nisbatan)
EDGE = 0.009  # kartadagi accent chiziq qalinligi (slayd bo'yidan ulush)
SENTENCE_END = re.compile(r"(?<=[.!?…])\s+(?=\S)")


def _paragraphs(content: str | list[str]) -> list[str]:
    return [content] if isinstance(content, str) else list(content)


@dataclass
class Overflow:
    """Eng kichik shriftda ham sig'magan matn (testlar va jurnal uchun)."""

    text: str
    size: float
    slide: int = 0  # 0 dan; `render_design` to'ldiradi


@dataclass
class Canvas:
    slide: object
    width: int  # EMU
    height: int
    style: Style
    area: Box  # xavfsiz hudud
    overflows: list[Overflow] = field(default_factory=list)
    # `asset_id` → rasm baytlari (yo'q yoki o'qilmasa None). Berilmasa rasmlar chizilmaydi.
    images: Callable[[str], bytes | None] | None = None
    missing_images: list[str] = field(default_factory=list)
    # Maket rejimi: oddiy (karta rangidagi) karta chizilmaydi — matn to'g'ridan-to'g'ri fonda.
    flat: bool = False

    @property
    def aspect(self) -> float:
        return self.width / self.height

    @property
    def scale(self) -> float:
        return Emu(self.height).inches / REFERENCE_HEIGHT_IN

    def pt(self, value: float) -> float:
        return value * self.scale

    def _emu(self, box: Box) -> tuple[int, int, int, int]:
        return (
            int(box.x * self.width),
            int(box.y * self.height),
            max(int(box.w * self.width), 1),
            max(int(box.h * self.height), 1),
        )

    # --- Joylashuv ---

    def row(self, box: Box, count: int, gap: float = 0.025) -> list[Box]:
        return row(box, count, gap, self.aspect)

    def column(self, box: Box, count: int, gap: float = 0.025) -> list[Box]:
        return column(box, count, gap)

    def grid(self, box: Box, count: int, cols: int, gap: float = 0.025) -> list[Box]:
        return grid(box, count, cols, gap, self.aspect)

    def square(self, box: Box, size: float, align: str = "left") -> Box:
        """Bo'yi `size` (slayd bo'yidan ulush) bo'lgan kvadrat, `box` ichida vertikal markazda."""
        w = size / self.aspect
        x = box.x if align == "left" else box.x + (box.w - w) / 2
        return Box(x, box.y + (box.h - size) / 2, w, size)

    def width_in(self, box: Box) -> float:
        return Emu(int(box.w * self.width)).inches

    def height_in(self, box: Box) -> float:
        return Emu(int(box.h * self.height)).inches

    # --- Shakllar ---

    def _fill(self, shape, color: str | None, alpha: int | None = None) -> None:
        if color is None:
            shape.fill.background()
        else:
            shape.fill.solid()
            shape.fill.fore_color.rgb = RGBColor.from_string(color)
            if alpha is not None and alpha < 100:
                srgb = shape.fill._xPr.find(f"{qn('a:solidFill')}/{qn('a:srgbClr')}")
                etree.SubElement(srgb, qn("a:alpha"), val=str(alpha * 1000))
        shape.line.fill.background()
        shape.shadow.inherit = False

    def card(
        self,
        box: Box,
        color: str | None = None,
        alpha: int | None = None,
        radius=0.08,
        edge: str | None = "auto",
    ):
        """Karta. Oddiy (karta rangidagi) kartada accent chiziq: keng va past kartada chapda,
        qolganida tepada (`edge` = "top" | "left" | None — chiziqsiz)."""
        plain = color is None or color == self.style.card
        if self.flat and plain:
            return None
        color = color or self.style.card
        if color == self.style.card and alpha is None:
            alpha = self.style.card_alpha
        shape = self.slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, *self._emu(box))
        self._fill(shape, color, alpha)
        if color == self.style.card and self.style.border and self.style.border_pt > 0:
            shape.line.fill.solid()
            shape.line.color.rgb = RGBColor.from_string(self.style.border)
            shape.line.width = Pt(self.style.border_pt * self.scale)
        # Burchak radiusi qisqa tomonga nisbatan bir xil ko'rinsin.
        short = min(box.w * self.width, box.h * self.height)
        shape.adjustments[0] = min(0.5, radius * self.height * 0.25 / short)
        shape.name = "card"
        if plain and edge:
            self._edge(box, edge, radius)
        return shape

    def _edge(self, box: Box, edge: str, radius: float) -> None:
        if edge == "auto":
            edge = "left" if box.w * self.aspect > 2.6 * box.h else "top"
        corner = min(radius * 0.25, box.h * 0.25)  # yumaloq burchakdan chiqmasin
        if edge == "left":
            width = EDGE / self.aspect
            strip = Box(box.x, box.y + corner, width, max(box.h - 2 * corner, EDGE))
        else:
            side = corner / self.aspect
            strip = Box(box.x + side, box.y, max(box.w - 2 * side, EDGE), EDGE)
        self.rect(strip, self.style.accent).name = "card-edge"

    def rect(self, box: Box, color: str):
        shape = self.slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, *self._emu(box))
        self._fill(shape, color)
        return shape

    def circle(self, box: Box, color: str):
        shape = self.slide.shapes.add_shape(MSO_SHAPE.OVAL, *self._emu(box))
        self._fill(shape, color)
        return shape

    def arrow(self, box: Box, color: str, direction: str = "right"):
        kinds = {"right": MSO_SHAPE.RIGHT_ARROW, "down": MSO_SHAPE.DOWN_ARROW}
        shape = self.slide.shapes.add_shape(kinds[direction], *self._emu(box))
        self._fill(shape, color)
        return shape

    def ring(self, box: Box, color: str, width_pt: float = 2):
        """Faqat chiziqli doira (to'ldirilmagan)."""
        shape = self.slide.shapes.add_shape(MSO_SHAPE.OVAL, *self._emu(box))
        shape.fill.background()
        shape.line.color.rgb = RGBColor.from_string(color)
        shape.line.width = Pt(self.pt(width_pt))
        shape.shadow.inherit = False
        return shape

    def line(self, start: tuple[float, float], end: tuple[float, float], color: str, width_pt=2):
        connector = self.slide.shapes.add_connector(
            MSO_CONNECTOR.STRAIGHT,
            int(start[0] * self.width),
            int(start[1] * self.height),
            int(end[0] * self.width),
            int(end[1] * self.height),
        )
        connector.line.color.rgb = RGBColor.from_string(color)
        connector.line.width = Pt(self.pt(width_pt))
        return connector

    # --- Rasm va formula ---

    def image_data(self, image: dict | None) -> bytes | None:
        """JSON'dagi `image` ({description, asset_id}) → baytlar. Yuklanmagan — None."""
        asset = (image or {}).get("asset_id")
        if not asset:
            return None
        data = self.images(asset) if self.images else None
        if data is None:
            self.missing_images.append(asset)
        return data

    def picture(self, box: Box, data: bytes, *, fit: str = "cover"):
        """Rasm cho'zilmaydi: `cover` — qutini to'ldiradi, ortig'i kesiladi; `contain` — to'liq
        ko'rinadi, quti markazida."""
        from PIL import Image

        with Image.open(io.BytesIO(data)) as image:
            ratio = image.width / max(image.height, 1)
        box_ratio = (box.w * self.width) / max(box.h * self.height, 1)
        if fit == "contain":
            if ratio > box_ratio:
                h = box.h * box_ratio / ratio
                box = Box(box.x, box.y + (box.h - h) / 2, box.w, h)
            else:
                w = box.w * ratio / box_ratio
                box = Box(box.x + (box.w - w) / 2, box.y, w, box.h)
        shape = self.slide.shapes.add_picture(io.BytesIO(data), *self._emu(box))
        if fit == "cover":
            if ratio > box_ratio:  # rasm kengroq — yon tomonlari kesiladi
                cut = (1 - box_ratio / ratio) / 2
                shape.crop_left = shape.crop_right = cut
            else:
                cut = (1 - ratio / box_ratio) / 2
                shape.crop_top = shape.crop_bottom = cut
        return shape

    def formula(
        self,
        box: Box,
        latex: str,
        *,
        max_pt: float,
        min_pt: float,
        color: str | None = None,
        align: str = "center",
        anchor: str = "middle",
    ) -> Box:
        """LaTeX formula rasmi: `max_pt` dan boshlab qutiga sig'guncha kichrayadi. Qaytaradi —
        rasm egallagan quti."""
        color = color or self.style.text
        box_w, box_h = Emu(int(box.w * self.width)).pt, Emu(int(box.h * self.height)).pt
        size = self.pt(max_pt)
        image = render_formula(latex, color, round(size, 1))
        scale = min(1.0, box_w / image.width_pt, box_h / image.height_pt)
        low = self.pt(_bounds(min_pt, max_pt)[0])
        while scale < 1.0 and size > low:
            # Chetki bo'shliq o'lchamga mutanosib emas — sig'guncha bir necha qadam.
            size = max(low, size * min(scale, 0.97))
            image = render_formula(latex, color, round(size, 1))
            scale = min(1.0, box_w / image.width_pt, box_h / image.height_pt)
        if scale < 1.0:
            self.overflows.append(Overflow(latex[:60], size))
        w = min(image.width_pt, box_w) / Emu(self.width).pt
        h = min(image.height_pt, box_h) / Emu(self.height).pt
        x = {"left": box.x, "center": box.x + (box.w - w) / 2, "right": box.right - w}[align]
        y = {"top": box.y, "middle": box.y + (box.h - h) / 2, "bottom": box.bottom - h}[anchor]
        placed = Box(x, y, w, h)
        shape = self.slide.shapes.add_picture(io.BytesIO(image.png), *self._emu(placed))
        shape.name = "formula"
        return placed

    def formula_size(self, latex: str, pt: float) -> tuple[float, float]:
        """Formulaning `pt` o'lchamdagi eni va bo'yi (slayd ulushida)."""
        image = render_formula(latex, self.style.text, round(self.pt(pt), 1))
        return image.width_pt / Emu(self.width).pt, image.height_pt / Emu(self.height).pt

    # --- Matn ---

    def text(
        self,
        box: Box,
        content: str | list[str],
        *,
        max_pt: float,
        min_pt: float,
        color: str | None = None,
        bold: bool = False,
        heading: bool = False,
        align: str = "left",
        anchor: str = "top",
        bullet: str | None = None,
        font: str | None = None,
        fixed: bool = False,
        lead: bool = False,
        decor: bool = False,
    ):
        """Matn qutisi: shrift `max_pt` dan `min_pt` gacha kichrayib qutiga sig'adi, lekin
        hech qachon `typo.FLOOR` (22pt) dan kichik emas.

        `content` ro'yxat bo'lsa — har biri alohida xatboshi; `bullet` — xatboshi belgisi;
        `decor` — bezak belgisi (doiradagi raqam): sig'masligi xato sanalmaydi;
        `lead` — birinchi gap qalin va ajratilgan rangda (uzun abzats boshi)."""
        if not fixed:  # `fixed` — o'lchamni chaqiruvchi hisoblagan (kod)
            min_pt, max_pt = _bounds(min_pt, max_pt)
        paragraphs = _paragraphs(content)
        inset = self._inset()
        indent_em = BULLET_EM if bullet else 0.0
        if fixed:  # o'lchamni chaqiruvchi o'zi hisoblagan (kod: qatorlar o'ralmaydi)
            result = fitting.Fit(self.pt(max_pt), True)
        else:
            result = self._fit(
                box, paragraphs, max_pt, min_pt, bold or heading or lead, bool(bullet)
            )
        if not result.fits and not decor:
            self.overflows.append(Overflow(" ".join(paragraphs)[:60], result.size))

        shape = self.slide.shapes.add_textbox(*self._emu(box))
        frame = shape.text_frame
        frame.word_wrap = not fixed
        frame.auto_size = MSO_AUTO_SIZE.NONE
        frame.margin_left = frame.margin_right = inset
        frame.margin_top = frame.margin_bottom = inset
        frame.vertical_anchor = ANCHOR[anchor]
        # `normAutofit` qo'yilmaydi: LibreOffice uni sig'ib turgan matnda ham kichraytiradi.
        # O'lcham shu yerda hisoblanadi (`fit`), schema chegaralari ichida matn sig'adi.
        font = font or (self.style.heading_font if heading else self.style.body_font)
        for index, value in enumerate(paragraphs):
            paragraph = frame.paragraphs[0] if index == 0 else frame.add_paragraph()
            paragraph.alignment = ALIGN[align]
            if index < len(paragraphs) - 1 and not fixed:
                paragraph.space_after = Pt(result.size * fitting.PARAGRAPH_GAP)
            if bullet:
                self._bullet(paragraph, bullet, result.size * indent_em, color)
            fallback = self.style.heading_color if heading else self.style.text
            pieces = [(value, bold or heading, color or fallback)]
            if lead and index == 0:
                # Birinchi gap ajratiladi; gap chegarasi yo'q bo'lsa — butun abzats oddiy.
                head, *rest = SENTENCE_END.split(value, maxsplit=1)
                if rest:
                    pieces = [
                        (head + " ", True, self._lead_color(color)),
                        (rest[0], heading, color or fallback),
                    ]
            for piece, is_bold, piece_color in pieces:
                run = paragraph.add_run()
                run.text = piece
                run.font.size = Pt(result.size)
                run.font.bold = is_bold
                run.font.name = font
                run.font.color.rgb = RGBColor.from_string(piece_color)
        return shape

    def _lead_color(self, color: str | None) -> str:
        """Ajratilgan birinchi gap: fonda — sarlavha rangi, kartada — o'qiladigan accent."""
        if color in (self.style.card_text, self.style.card_muted):
            return self._bullet_color(color)
        return self.style.heading_color

    def _inset(self) -> int:
        return Emu(int(914400 * INSET * self.scale))

    def _fit(self, box: Box, paragraphs, max_pt, min_pt, bold: bool, bullet: bool) -> fitting.Fit:
        inset = self._inset()
        width_pt = Emu(int(box.w * self.width) - 2 * inset).pt
        height_pt = Emu(int(box.h * self.height) - 2 * inset).pt
        hi, lo = self.pt(max_pt), self.pt(min_pt)
        result = fitting.fit(paragraphs, width_pt, height_pt, hi, lo, bold=bold)
        if bullet:  # belgi uchun joy: o'lchamga bog'liq, qayta hisoblanadi
            result = fitting.fit(
                paragraphs, width_pt - result.size * BULLET_EM, height_pt, hi, lo, bold=bold
            )
        return result

    def fit_pt(
        self,
        items: list[tuple[Box, str | list[str]]],
        *,
        max_pt: float,
        min_pt: float,
        bold: bool = False,
        bullet: bool = False,
    ) -> float:
        """Bir guruh matnlar uchun umumiy o'lcham (7.5" slayd pt'ida): hammasiga sig'adigan
        eng kattasi — yonma-yon kartalarda shrift bir xil bo'ladi. Chegaralar — `_bounds`."""
        min_pt, max_pt = _bounds(min_pt, max_pt)
        size = max_pt
        for box, content in items:
            result = self._fit(box, _paragraphs(content), max_pt, min_pt, bold, bullet)
            size = min(size, result.size / self.scale)
        return max(min_pt, size)

    def fits(self, box: Box, content: str | list[str], pt: float, *, bold=False, bullet=False):
        """`pt` o'lchamda (7.5" shkalasida) matn qutiga sig'adimi — `text()` bilan bir xil hisob."""
        return self._fit(box, _paragraphs(content), pt, pt, bold, bullet).fits

    def height_of(
        self,
        box: Box,
        content: str | list[str],
        pt: float,
        *,
        bold=False,
        bullet=False,
        allow_break=True,
    ) -> float:
        """`box` enida `pt` o'lchamdagi matnga kerak bo'lgan balandlik (slayd bo'yidan ulush)."""
        inset = self._inset()
        size = self.pt(pt)
        width_pt = Emu(int(box.w * self.width) - 2 * inset).pt - (size * BULLET_EM if bullet else 0)
        need = fitting.text_height(
            _paragraphs(content), width_pt, size, bold, fitting.LINE, fitting.PARAGRAPH_GAP,
            allow_break,
        )  # fmt: skip
        if need == float("inf"):
            return need
        return (Pt(need) + 2 * inset) / self.height

    def _bullet(self, paragraph, char: str, indent_pt: float, color: str | None) -> None:
        props = paragraph._p.get_or_add_pPr()
        props.set("marL", str(int(Pt(indent_pt))))
        props.set("indent", str(-int(Pt(indent_pt))))
        clr = etree.SubElement(props, qn("a:buClr"))
        etree.SubElement(clr, qn("a:srgbClr"), val=self._bullet_color(color))
        etree.SubElement(props, qn("a:buFont"), typeface="Arial")
        etree.SubElement(props, qn("a:buChar"), char=char)

    def _bullet_color(self, color: str | None) -> str:
        """Karta ichida (matn — karta rangida) belgi accent rangida, agar kartada o'qilsa;
        fon ustida — fonda o'qiladigan accent."""
        style = self.style
        if color not in (style.card_text, style.card_muted):
            return style.accent_text()
        return style.accent if contrast(style.accent, style.card) >= 2.5 else style.card_text

    def card_accent(self, min_contrast: float = 3.0) -> str:
        """Kartada katta raqam/sana uchun accent: o'qilmasa matn rangiga qarab to'qlashadi."""
        style = self.style
        for share in (0, 0.3, 0.55):
            color = mix(style.accent, style.card_text, share)
            if contrast(color, style.card) >= min_contrast:
                return color
        return style.card_text

    # --- Tayyor bloklar ---

    def heading(self, title: str, *, align: str = "left", height: float = 0.17) -> Box:
        """Slayd sarlavhasi va accent chiziq; qaytaradi — sarlavhadan pastdagi hudud."""
        area = self.area
        box = Box(area.x, area.y, area.w, area.h * height)
        self.text(
            box, title, max_pt=typo.SLIDE_TITLE, min_pt=typo.FLOOR, heading=True,
            align=align, anchor="bottom",
        )  # fmt: skip
        bar_w = min(0.09, area.w * 0.25)
        bar_x = area.x if align == "left" else area.x + (area.w - bar_w) / 2
        self.rect(Box(bar_x, box.bottom + 0.012, bar_w, EDGE), self.style.accent)
        top = box.bottom + 0.06
        return area.below(top)


def _bounds(min_pt: float, max_pt: float) -> tuple[float, float]:
    """Shrift chegaralari: kamida `typo.FLOOR`; `FLOOR` gacha ruxsat berilgan matn sig'masa
    `typo.EMERGENCY` gacha kichrayadi (o'lcham eng kattadan tanlanadi — sig'sa 22pt qoladi)."""
    max_pt = max(max_pt, typo.FLOOR)
    low = typo.EMERGENCY if min_pt <= typo.FLOOR + 1e-6 else min_pt
    return low, max(max_pt, min_pt)
