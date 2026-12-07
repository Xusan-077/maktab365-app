"""Namuna PPTX shablonlar.

- `build_design_template` — yangi tizim (yuklab olish tugmasi): `title` va `content` maketlari,
  faqat fon va bezak. Admin PowerPoint'da (Slide Master) qayta bezaydi va yuklaydi.
- `build_template` — eski tizim: 8 ta maket, matn joylari qoidaga ko'ra nomlangan (`pptx_rules`).
  Shu modul geografiya shablonini ham yasaydi (`manage.py make_pptx_template`).

python-pptx yangi maket yarata olmaydi, shuning uchun standart shablonning maketlari qayta
ishlatiladi: ortiqchasi olib tashlanadi, qolgani nomlanadi va ichi (fon, shakllar, joylar)
yangidan yoziladi.
"""

import io
from dataclasses import dataclass
from xml.sax.saxutils import escape

from lxml import etree
from pptx import Presentation as PptxFile
from pptx.opc.constants import RELATIONSHIP_TYPE as RT
from pptx.oxml import parse_xml

from .pptx_rules import LAYOUT_RULES, parse_part_xml

A = "http://schemas.openxmlformats.org/drawingml/2006/main"
EMU = 914400  # 1 dyuym
WIDTH, HEIGHT = 13.333, 7.5
NS = (
    'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" '
    'xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" '
    'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"'
)


@dataclass(frozen=True)
class Palette:
    primary: str
    secondary: str
    surface: str
    ink: str
    muted: str
    tint: str
    on_primary: str = "FFFFFF"


NEUTRAL = Palette("1D4ED8", "60A5FA", "FFFFFF", "0F172A", "475569", "EFF6FF")
GEOGRAFIYA = Palette("0E7490", "0F766E", "F0FDFA", "0F2E33", "46676B", "CCFBF1")


class _Layout:
    """Bitta maketning shakllari (XML), id'lar ketma-ket."""

    def __init__(self, palette: Palette):
        self.p = palette
        self.items: list[str] = []
        self.next_id = 2
        self.next_idx = 10

    def _id(self) -> int:
        self.next_id += 1
        return self.next_id

    @staticmethod
    def _xfrm(x, y, w, h) -> str:
        return (
            f'<a:xfrm><a:off x="{int(x * EMU)}" y="{int(y * EMU)}"/>'
            f'<a:ext cx="{int(w * EMU)}" cy="{int(h * EMU)}"/></a:xfrm>'
        )

    def shape(
        self, x, y, w, h, fill, geom="rect", text="", size=14, color=None, bold=False, align="ctr"
    ):
        """Dekorativ shakl (joy emas): fon bloklari, belgilar. `fill=None` — fonsiz (faqat matn)."""
        body = ""
        if text:
            body = (
                f'<p:txBody><a:bodyPr anchor="ctr"/><a:lstStyle/><a:p><a:pPr algn="{align}"/>'
                f'<a:r><a:rPr lang="uz-UZ" sz="{size * 100}" b="{int(bold)}">'
                f'<a:solidFill><a:srgbClr val="{color or self.p.on_primary}"/></a:solidFill>'
                f"</a:rPr><a:t>{escape(text)}</a:t></a:r></a:p></p:txBody>"
            )
        paint = f'<a:solidFill><a:srgbClr val="{fill}"/></a:solidFill>' if fill else "<a:noFill/>"
        shape_id = self._id()
        self.items.append(
            f'<p:sp {NS}><p:nvSpPr><p:cNvPr id="{shape_id}" name="decor {shape_id}"/><p:cNvSpPr/>'
            f'<p:nvPr userDrawn="1"/></p:nvSpPr><p:spPr>{self._xfrm(x, y, w, h)}'
            f'<a:prstGeom prst="{geom}"><a:avLst/></a:prstGeom>'
            f"{paint}<a:ln><a:noFill/></a:ln>"
            f"</p:spPr>{body}</p:sp>"
        )

    def placeholder(
        self,
        name,
        x,
        y,
        w,
        h,
        size,
        color=None,
        bold=False,
        align="l",
        anchor="t",
        kind="body",
        card=False,
    ):
        """Nomlangan matn joyi (Selection Pane'dagi nom = `name`).

        `card=True` — karta foni joyning o'zida (shakl + rang + belgi): joy ishlatilmasa (3 band
        bo'lsa `item_4`) u slayddan o'chadi va bo'sh karta qolmaydi."""
        if kind == "title":
            ph = '<p:ph type="title"/>'
        else:
            ph = f'<p:ph type="{kind}" idx="{self.next_idx}"/>'
            self.next_idx += 1
        text, look = "", ""
        insets = bullet = ""
        if card:
            look = (
                '<a:prstGeom prst="roundRect"><a:avLst/></a:prstGeom>'
                f'<a:solidFill><a:srgbClr val="{self.p.tint}"/></a:solidFill>'
                "<a:ln><a:noFill/></a:ln>"
            )
            insets = ' lIns="274320" rIns="182880" tIns="91440" bIns="91440"'
            bullet = (
                'marL="342900" indent="-342900"><a:buClr><a:srgbClr val="' + self.p.primary + '"/>'
                '</a:buClr><a:buFont typeface="Arial"/><a:buChar char="●"/>'
            )
        else:
            bullet = 'marL="0" indent="0"><a:buNone/>'
        if kind != "tbl":
            text = (
                f'<p:txBody><a:bodyPr wrap="square" anchor="{anchor}"{insets}><a:normAutofit/>'
                f'</a:bodyPr><a:lstStyle><a:lvl1pPr algn="{align}" {bullet}'
                f'<a:defRPr sz="{size * 100}" b="{int(bold)}">'
                f'<a:solidFill><a:srgbClr val="{color or self.p.ink}"/></a:solidFill>'
                f"</a:defRPr></a:lvl1pPr></a:lstStyle>"
                f'<a:p><a:r><a:rPr lang="uz-UZ"/><a:t>{escape(name)}</a:t></a:r></a:p></p:txBody>'
            )
        shape_id = self._id()
        self.items.append(
            f'<p:sp {NS}><p:nvSpPr><p:cNvPr id="{shape_id}" name="{escape(name)}"/>'
            f'<p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr>{ph}</p:nvPr></p:nvSpPr>'
            f"<p:spPr>{self._xfrm(x, y, w, h)}{look}</p:spPr>{text}</p:sp>"
        )

    def heading(self, name="title", y=0.55, color=None, mark=None):
        self.shape(0.6, y + 0.12, 0.12, 0.75, mark or self.p.primary)
        self.placeholder(name, 0.95, y, 11.8, 1.0, 34, color, bold=True, anchor="ctr", kind="title")


def _cards(lay: _Layout, names: list[str], top=1.95, size=22) -> None:
    """2×2 kartalar: har biri — foni bilan bitta matn joyi."""
    w, h, gap = 5.85, 2.3, 0.3
    for number, name in enumerate(names):
        col, row = number % 2, number // 2
        x, y = 0.6 + col * (w + gap), top + row * (h + gap)
        lay.placeholder(name, x, y, w, h, size, anchor="ctr", card=True)


def _design(kind: str, palette: Palette) -> tuple[str, list[str]]:
    lay = _Layout(palette)
    p = palette
    bg = p.surface
    if kind == "title":
        bg = p.primary
        lay.shape(9.4, -1.6, 5.6, 5.6, p.secondary, geom="ellipse")
        lay.shape(-1.2, 5.3, 3.6, 3.6, p.secondary, geom="ellipse")
        lay.placeholder(
            "title", 0.9, 2.0, 10.5, 2.0, 48, p.on_primary, True, anchor="b", kind="title"
        )
        lay.placeholder("subtitle", 0.9, 4.2, 10.5, 1.2, 22, p.tint)
        lay.shape(0.9, 6.55, 3.0, 0.4, None, text="darslik365.uz", size=12, color=p.tint, align="l")
    elif kind == "plan":
        lay.heading()
        for number in range(4):
            y = 1.9 + number * 1.25
            lay.placeholder(f"item_{number + 1}", 0.95, y, 11.8, 1.05, 22, anchor="ctr", card=True)
    elif kind == "definition":
        lay.shape(0, 0, 0.35, HEIGHT, p.primary)
        lay.placeholder("term", 0.95, 0.9, 11.8, 1.3, 40, p.primary, True, anchor="b", kind="title")
        lay.shape(0.95, 2.5, 11.8, 4.2, p.tint, geom="roundRect")
        lay.placeholder("text", 1.35, 2.8, 11.0, 3.6, 24)
    elif kind == "points":
        lay.heading()
        _cards(lay, [f"item_{n}" for n in range(1, 5)])
    elif kind == "facts":
        lay.heading()
        w = 2.8
        for number in range(4):
            x = 0.6 + number * (w + 0.2)
            lay.shape(x, 2.2, w, 0.12, p.primary)
            lay.placeholder(
                f"stat_{number + 1}_value", x, 2.5, w, 1.5, 40, p.primary, True, "ctr", "ctr"
            )
            lay.placeholder(f"stat_{number + 1}_label", x, 4.1, w, 1.7, 18, p.muted, align="ctr")
    elif kind == "table":
        lay.heading()
        lay.placeholder("table", 0.6, 1.9, 12.1, 5.0, 16, kind="tbl")
    elif kind == "quiz":
        lay.shape(0.6, 0.5, 1.2, 1.2, p.primary, geom="ellipse", text="?", size=36, bold=True)
        lay.placeholder("question", 2.1, 0.45, 10.6, 1.4, 28, bold=True, anchor="ctr", kind="title")
        _cards(lay, [f"option_{n}" for n in range(1, 5)], top=2.2, size=20)
    elif kind == "summary":
        bg = p.primary
        lay.heading(color=p.on_primary, mark=p.tint)
        _cards(lay, [f"item_{n}" for n in range(1, 5)])
    return bg, lay.items


def _theme_colors(master, palette: Palette) -> None:
    """Tema ranglari (accent1/2, matn): jadval uslubi va yangi shakllar shablonga mos bo'ladi."""
    theme = master.part.part_related_by(RT.THEME)
    root = parse_part_xml(theme.blob)
    scheme = root.find(f".//{{{A}}}clrScheme")
    for tag, value in (("accent1", palette.primary), ("accent2", palette.secondary)):
        slot = scheme.find(f"{{{A}}}{tag}")
        for child in list(slot):
            slot.remove(child)
        etree.SubElement(slot, f"{{{A}}}srgbClr", val=value)
    theme._blob = etree.tostring(root, xml_declaration=True, encoding="UTF-8", standalone=True)


def build_template(palette: Palette = NEUTRAL) -> bytes:
    prs = PptxFile()
    prs.slide_width, prs.slide_height = int(WIDTH * EMU), int(HEIGHT * EMU)
    master = prs.slide_masters[0]
    _theme_colors(master, palette)
    layouts = list(master.slide_layouts)
    kinds = list(LAYOUT_RULES)
    for extra in layouts[len(kinds) :]:
        master.slide_layouts.remove(extra)
    for kind, layout in zip(kinds, layouts, strict=False):
        c_sld = layout._element.cSld
        c_sld.set("name", kind)
        for old in c_sld.findall("{*}bg"):
            c_sld.remove(old)
        bg, shapes = _design(kind, palette)
        c_sld.insert(
            0,
            parse_xml(
                f'<p:bg {NS}><p:bgPr><a:solidFill><a:srgbClr val="{bg}"/></a:solidFill>'
                "<a:effectLst/></p:bgPr></p:bg>"
            ),
        )
        tree = c_sld.spTree
        for child in list(tree)[2:]:  # nvGrpSpPr va grpSpPr qoladi
            tree.remove(child)
        for xml in shapes:
            tree.append(parse_xml(xml))
    out = io.BytesIO()
    prs.save(out)
    return out.getvalue()


DARK = Palette("F59E0B", "38BDF8", "0F172A", "F8FAFC", "CBD5E1", "1E293B", on_primary="0F172A")


def _design_layout(kind: str, palette: Palette) -> tuple[str, list[str]]:
    lay = _Layout(palette)
    p = palette
    if kind == "title":
        lay.shape(9.4, -1.6, 5.6, 5.6, p.secondary, geom="ellipse")
        lay.shape(-1.2, 5.3, 3.6, 3.6, p.secondary, geom="ellipse")
        lay.shape(0.9, 6.55, 3.0, 0.4, None, text="darslik365.uz", size=12, color=p.tint, align="l")
        return p.primary, lay.items
    lay.shape(0, 0, 0.18, HEIGHT, p.primary)
    lay.shape(11.6, 6.75, 1.5, 0.4, None, text="darslik365.uz", size=10, color=p.muted, align="r")
    return p.surface, lay.items


def build_design_template(palette: Palette = NEUTRAL) -> bytes:
    """Yangi tizim shabloni: `title` (titul foni) va `content` (oddiy slayd foni) maketlari."""
    prs = PptxFile()
    prs.slide_width, prs.slide_height = int(WIDTH * EMU), int(HEIGHT * EMU)
    master = prs.slide_masters[0]
    _theme_colors(master, palette)
    layouts = list(master.slide_layouts)
    for extra in layouts[2:]:
        master.slide_layouts.remove(extra)
    for kind, layout in zip(("title", "content"), layouts, strict=False):
        c_sld = layout._element.cSld
        c_sld.set("name", kind)
        for old in c_sld.findall("{*}bg"):
            c_sld.remove(old)
        bg, shapes = _design_layout(kind, palette)
        c_sld.insert(
            0,
            parse_xml(
                f'<p:bg {NS}><p:bgPr><a:solidFill><a:srgbClr val="{bg}"/></a:solidFill>'
                "<a:effectLst/></p:bgPr></p:bg>"
            ),
        )
        tree = c_sld.spTree
        for child in list(tree)[2:]:
            tree.remove(child)
        for xml in shapes:
            tree.append(parse_xml(xml))
    out = io.BytesIO()
    prs.save(out)
    return out.getvalue()
