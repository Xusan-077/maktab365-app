"""JSON taqdimotni PPTX shablonga joylash (python-pptx).

Har sahifa (`deck_split.deck_pages` — 4 band / 6 qator bo'yicha bo'lingan slayd) uchun shablonning
mos maketidan yangi slayd qo'shiladi va matn joylari to'ldiriladi. Maketdagi fon, rasm, ikonka va
dizayn o'zgarmaydi. Shablondagi mavjud slaydlar olib tashlanadi; ishlatilmagan joylar (masalan
3 band bo'lsa `item_4`) slayddan o'chiriladi — bo'sh ramka qolmaydi.

Matn sig'maslik: har joyga «Shrink text on overflow» (`normAutofit`) yoqiladi. LibreOffice uni
chizishda o'zi hisoblaydi; PowerPoint esa faqat matn tahrirlanganda — shuning uchun kichraytirish
darajasi (`fontScale`) shu yerda taxminan hisoblab yoziladi. Asosiy himoya — sxema limitlari.
"""

import copy
import io
import math

from pptx import Presentation as PptxFile
from pptx.enum.text import MSO_ANCHOR, MSO_AUTO_SIZE
from pptx.oxml import parse_xml
from pptx.oxml.ns import qn
from pptx.util import Emu, Pt

from .deck_split import DeckPage, deck_pages
from .pptx_rules import layouts_by_type, norm, placeholders_by_name

LETTERS = "ABCD"
DEFAULT_TITLES = {"plan": "Dars rejasi", "summary": "Xulosa"}
ANSWER_LABEL = "To‘g‘ri javob"
MIN_SCALE = 0.4
# Matn ramkasining standart ichki chekkalari (0.1" yon, 0.05" yuqori/past).
INSET_X, INSET_Y = Emu(91440 * 2), Emu(45720 * 2)


class RenderError(Exception):
    def __init__(self, code: str):
        super().__init__(code)
        self.code = code


def _clear_slides(prs) -> None:
    slide_ids = prs.slides._sldIdLst
    for slide_id in list(slide_ids):
        prs.part.drop_rel(slide_id.rId)
        slide_ids.remove(slide_id)


def _first_size(element, paths: tuple[str, ...]) -> float | None:
    for path in paths:
        for node in element.iterfind(path, namespaces=element.nsmap | {"a": _A, "p": _P}):
            if node.get("sz"):
                return int(node.get("sz")) / 100
    return None


_A = "http://schemas.openxmlformats.org/drawingml/2006/main"
_P = "http://schemas.openxmlformats.org/presentationml/2006/main"
_NSDECL = f'xmlns:a="{_A}"'
_LEVEL1 = (".//a:lstStyle/a:lvl1pPr/a:defRPr", ".//a:p/a:r/a:rPr", ".//a:endParaRPr")


def _base_size(layout_ph, master, is_title: bool) -> float:
    """Joyning asosiy shrift o'lchami (pt): maket → master joyi → master matn uslublari."""
    size = _first_size(layout_ph._element, _LEVEL1)
    if size:
        return size
    kind = layout_ph.placeholder_format.type
    for master_ph in master.placeholders:
        if master_ph.placeholder_format.type == kind:
            size = _first_size(master_ph._element, _LEVEL1)
            if size:
                return size
    styles = master._element.find(qn("p:txStyles"))
    if styles is not None:
        style = styles.find(qn("p:titleStyle" if is_title else "p:bodyStyle"))
        if style is not None:
            size = _first_size(style, ("./a:lvl1pPr/a:defRPr",))
            if size:
                return size
    return 32.0 if is_title else 18.0


def fit_scale(width: int, height: int, lines: list[str], size_pt: float) -> float:
    """Matn ramkaga sig'ishi uchun shrift ko'paytuvchisi (1 — o'zgarmaydi, ≥ `MIN_SCALE`)."""
    usable_w, usable_h = width - INSET_X, height - INSET_Y
    if usable_w <= 0 or usable_h <= 0:
        return 1.0

    def needed(scale: float) -> float:
        size = size_pt * scale * 12700
        per_line = max(1, int(usable_w // (size * 0.52)))
        count = sum(max(1, math.ceil(len(line) / per_line)) for line in lines)
        return count * size * (1.2 if scale >= 1 else 1.08)

    scale = 1.0
    while scale > MIN_SCALE and needed(scale) > usable_h:
        scale = round(scale - 0.025, 3)
    return max(scale, MIN_SCALE)


def _set_text(shape, lines: list[str], layout_ph, master) -> None:
    frame = shape.text_frame
    frame.text = "\n".join(line.replace("\n", "\v") for line in lines)
    frame.word_wrap = True
    frame.auto_size = MSO_AUTO_SIZE.TEXT_TO_FIT_SHAPE
    is_title = norm(layout_ph.name) in ("title", "question", "term")
    scale = fit_scale(
        shape.width or 0, shape.height or 0, lines, _base_size(layout_ph, master, is_title)
    )
    if scale < 1:
        autofit = frame._bodyPr.find(qn("a:normAutofit"))
        autofit.set("fontScale", str(int(scale * 100000)))
        autofit.set("lnSpcReduction", "10000")


def _detach_looks(layouts: dict) -> dict:
    """Maket joylarining ko'rinishi (shakl, fon, chegara) va namuna matnini olib tashlaydi.

    LibreOffice maketdagi ba'zi joylarni (masalan fonli `item_4`) slaydda oddiy shakl qilib, namuna
    matni bilan chizadi — slaydda ishlatilmagan joy o'rnida «item_4» ko'rinib qolardi. Shuning
    uchun ko'rinish har slayd joyiga ko'chiriladi (`_attach_look`), maketda esa bo'sh joy qoladi.
    Qaytaradi: (maket, idx) → spPr bolalari (xfrm'siz)."""
    looks: dict = {}
    for layout in layouts.values():
        for placeholder in layout.placeholders:
            sp_pr = placeholder._element.spPr
            parts = [child for child in sp_pr if child.tag != qn("a:xfrm")]
            looks[(id(layout), placeholder.placeholder_format.idx)] = [
                copy.deepcopy(child) for child in parts
            ]
            for child in parts:
                sp_pr.remove(child)
            body = placeholder._element.txBody
            if body is not None:
                for paragraph in body.findall(qn("a:p")):
                    body.remove(paragraph)
                body.append(parse_xml(f"<a:p {_NSDECL}/>"))
    return looks


def _attach_look(shape, look: list) -> None:
    sp_pr = shape._element.spPr
    for child in look:
        sp_pr.append(copy.deepcopy(child))


TABLE_MAX_PT = 24
TABLE_MIN_PT = 12


def table_font_size(width: int, height: int, columns: list[str], rows: list[list[str]]) -> float:
    """Jadval shrifti (pt): qator balandligining ~45%, 12..24; eng uzun katak 2 qatorga sig'sin."""
    count = len(rows) + 1
    row_pt = Emu(height).pt / count
    size = min(TABLE_MAX_PT, row_pt * 0.45)
    column_pt = Emu(width).pt / max(len(columns), 1) - 14  # katak ichki chetlari
    longest = max((len(text) for text in [*columns, *(c for r in rows for c in r)]), default=1)
    # Belgining o'rtacha eni ~0.5 em; 2 qatordan oshmasin.
    size = min(size, column_pt * 2 / max(longest * 0.5, 1))
    return max(TABLE_MIN_PT, round(size * 2) / 2)


def _table(slide, shape, columns: list[str], rows: list[list[str]]) -> None:
    """Jadval joyi o'rniga shu o'lchamdagi jadval (uslubi — shablon temasidan)."""
    left, top, width, height = shape.left, shape.top, shape.width, shape.height
    shape._element.getparent().remove(shape._element)
    count = len(rows) + 1
    table = slide.shapes.add_table(count, len(columns), left, top, width, height).table
    size = Pt(table_font_size(width, height, columns, rows))
    for column, name in enumerate(columns):
        table.cell(0, column).text = name
    for row_index, row in enumerate(rows, start=1):
        for column, value in enumerate(row):
            table.cell(row_index, column).text = value
    for row_index, row in enumerate(table.rows):
        row.height = int(height / count)
        for cell in row.cells:
            cell.vertical_anchor = MSO_ANCHOR.MIDDLE
            cell.margin_left = cell.margin_right = Pt(7)
            for paragraph in cell.text_frame.paragraphs:
                for run in paragraph.runs:
                    run.font.size = size
                    run.font.bold = row_index == 0


def _page_texts(page: DeckPage) -> tuple[dict[str, list[str]], str]:
    """Matn joyi → qatorlar va izoh (speaker notes)."""
    slide = page.slide
    kind = slide["type"]
    suffix = f" ({page.part[0]}/{page.part[1]})" if page.part else ""
    texts: dict[str, list[str]] = {}
    notes = ""
    if kind == "title":
        texts["title"] = [slide["title"]]
        if slide.get("subtitle"):
            texts["subtitle"] = [slide["subtitle"]]
    elif kind in ("plan", "summary", "points"):
        texts["title"] = [(slide.get("title") or DEFAULT_TITLES[kind]) + suffix]
        for number, item in enumerate(slide["items"], start=1):
            texts[f"item_{number}"] = [item]
    elif kind == "definition":
        texts["term"] = [slide["term"]]
        texts["text"] = [slide["text"]]
    elif kind == "facts":
        texts["title"] = [slide["title"]]
        for number, stat in enumerate(slide["stats"], start=1):
            texts[f"stat_{number}_value"] = [stat["value"]]
            texts[f"stat_{number}_label"] = [stat["label"]]
    elif kind == "table":
        texts["title"] = [slide["title"] + suffix]
    elif kind == "quiz":
        texts["question"] = [slide["question"]]
        for number, option in enumerate(slide["options"]):
            texts[f"option_{number + 1}"] = [f"{LETTERS[number]}) {option}"]
        answer = slide["answer"]
        notes = f"{ANSWER_LABEL}: {LETTERS[answer]}) {slide['options'][answer]}"
        texts["answer"] = [notes]
    return texts, notes


def render_deck(template: bytes, slides: list[dict], topic: str = "") -> bytes:
    """Tekshirilgan slaydlar (`deck_rules.validate_deck`) → tayyor `.pptx` baytlari."""
    try:
        prs = PptxFile(io.BytesIO(template))
    except Exception as exc:  # noqa: BLE001
        raise RenderError("invalid_template") from exc
    layouts = layouts_by_type(prs)
    _clear_slides(prs)
    looks = _detach_looks(layouts)

    for page in deck_pages(slides):
        kind = page.slide["type"]
        layout = layouts.get(kind)
        if layout is None:
            raise RenderError(f"layout_missing:{kind}")
        by_name = placeholders_by_name(layout)
        slide = prs.slides.add_slide(layout)
        texts, notes = _page_texts(page)
        used: set[int] = set()
        for name, layout_ph in by_name.items():
            idx = layout_ph.placeholder_format.idx
            try:
                shape = slide.placeholders[idx]
            except KeyError:
                continue
            if name == "table" and kind == "table":
                _table(slide, shape, page.slide["columns"], page.slide["rows"])
                used.add(idx)
            elif name in texts:
                _set_text(shape, texts[name], layout_ph, layout.slide_master)
                used.add(idx)
        for shape in list(slide.placeholders):
            idx = shape.placeholder_format.idx
            if idx in used:
                _attach_look(shape, looks.get((id(layout), idx), []))
            else:
                shape._element.getparent().remove(shape._element)
        if notes:
            slide.notes_slide.notes_text_frame.text = notes

    prs.core_properties.title = topic[:200]
    prs.core_properties.author = "darslik365.uz"
    out = io.BytesIO()
    prs.save(out)
    return out.getvalue()
