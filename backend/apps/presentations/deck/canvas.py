"""Bitta slaydga chizish: matn, karta, doira, chiziq. Koordinatalar — `Box` (slayd ulushida).

Shrift o'lchamlari 7.5" balandlikdagi slayd uchun yoziladi va haqiqiy slayd bo'yiga
moslashtiriladi (`scale`): Canva'ning 11.25" slaydida ham matn ulushi bir xil ko'rinadi.
"""

from dataclasses import dataclass, field

from lxml import etree
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_CONNECTOR, MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, MSO_AUTO_SIZE, PP_ALIGN
from pptx.oxml.ns import qn
from pptx.util import Emu, Pt

from . import text as fitting
from .geometry import Box, column, grid, row
from .style import Style

REFERENCE_HEIGHT_IN = 7.5
ALIGN = {"left": PP_ALIGN.LEFT, "center": PP_ALIGN.CENTER, "right": PP_ALIGN.RIGHT}
ANCHOR = {"top": MSO_ANCHOR.TOP, "middle": MSO_ANCHOR.MIDDLE, "bottom": MSO_ANCHOR.BOTTOM}
INSET = 0.06  # matn ramkasi ichki chekkasi (dyuym, `scale` bilan)
BULLET_EM = 1.1  # xatboshi belgisi uchun chap chekka (o'lchamga nisbatan)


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

    def card(self, box: Box, color: str | None = None, alpha: int | None = None, radius=0.08):
        color = color or self.style.card
        if color == self.style.card and alpha is None:
            alpha = self.style.card_alpha
        shape = self.slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, *self._emu(box))
        self._fill(shape, color, alpha)
        # Burchak radiusi qisqa tomonga nisbatan bir xil ko'rinsin.
        short = min(box.w * self.width, box.h * self.height)
        shape.adjustments[0] = min(0.5, radius * self.height * 0.25 / short)
        shape.name = "card"
        return shape

    def rect(self, box: Box, color: str):
        shape = self.slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, *self._emu(box))
        self._fill(shape, color)
        return shape

    def circle(self, box: Box, color: str):
        shape = self.slide.shapes.add_shape(MSO_SHAPE.OVAL, *self._emu(box))
        self._fill(shape, color)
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
    ):
        """Matn qutisi: shrift `max_pt` dan `min_pt` gacha kichrayib qutiga sig'adi.

        `content` ro'yxat bo'lsa — har biri alohida xatboshi; `bullet` — xatboshi belgisi."""
        paragraphs = _paragraphs(content)
        inset = self._inset()
        indent_em = BULLET_EM if bullet else 0.0
        result = self._fit(box, paragraphs, max_pt, min_pt, bold or heading, bool(bullet))
        if not result.fits:
            self.overflows.append(Overflow(" ".join(paragraphs)[:60], result.size))

        shape = self.slide.shapes.add_textbox(*self._emu(box))
        frame = shape.text_frame
        frame.word_wrap = True
        frame.auto_size = MSO_AUTO_SIZE.NONE
        frame.margin_left = frame.margin_right = inset
        frame.margin_top = frame.margin_bottom = inset
        frame.vertical_anchor = ANCHOR[anchor]
        # `normAutofit` qo'yilmaydi: LibreOffice uni sig'ib turgan matnda ham kichraytiradi.
        # O'lcham shu yerda hisoblanadi (`fit`), schema chegaralari ichida matn sig'adi.
        font = self.style.heading_font if heading else self.style.body_font
        for index, value in enumerate(paragraphs):
            paragraph = frame.paragraphs[0] if index == 0 else frame.add_paragraph()
            paragraph.alignment = ALIGN[align]
            if index < len(paragraphs) - 1:
                paragraph.space_after = Pt(result.size * fitting.PARAGRAPH_GAP)
            if bullet:
                self._bullet(paragraph, bullet, result.size * indent_em, color)
            run = paragraph.add_run()
            run.text = value
            run.font.size = Pt(result.size)
            run.font.bold = bold or heading
            run.font.name = font
            run.font.color.rgb = RGBColor.from_string(color or self.style.text)
        return shape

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
        eng kattasi — yonma-yon kartalarda shrift bir xil bo'ladi."""
        size = max_pt
        for box, content in items:
            result = self._fit(box, _paragraphs(content), max_pt, min_pt, bold, bullet)
            size = min(size, result.size / self.scale)
        return max(min_pt, size)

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
        etree.SubElement(clr, qn("a:srgbClr"), val=self.style.accent_text())
        etree.SubElement(props, qn("a:buFont"), typeface="Arial")
        etree.SubElement(props, qn("a:buChar"), char=char)
        del color

    # --- Tayyor bloklar ---

    def heading(self, title: str, *, align: str = "left", height: float = 0.17) -> Box:
        """Slayd sarlavhasi va accent chiziq; qaytaradi — sarlavhadan pastdagi hudud."""
        area = self.area
        box = Box(area.x, area.y, area.w, area.h * height)
        self.text(box, title, max_pt=36, min_pt=22, heading=True, align=align, anchor="bottom")
        bar_w = min(0.09, area.w * 0.25)
        bar_x = area.x if align == "left" else area.x + (area.w - bar_w) / 2
        self.rect(Box(bar_x, box.bottom + 0.012, bar_w, 0.008), self.style.accent)
        top = box.bottom + 0.06
        return area.below(top)
