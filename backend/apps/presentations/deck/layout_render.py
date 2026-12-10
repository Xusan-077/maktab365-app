"""Maketli chizish: shablonda slayd turi uchun saqlangan element maketi (`slide_layouts`) bo'lsa,
slayd FAQAT matndan iborat bo'ladi — karta, chiziq, nishon va boshqa bezaklarsiz; har matn
maketdagi joyda, o'lcham, shrift, rang va tekislashda turadi.

Element ta'riflari frontend `lib/presentations/slide-renderer/layout.ts` (`ELEMENT_DEFS`) bilan
bir xil: kalitlar, standart joy/uslub va har elementga qaysi maydondan matn yig'ilishi. Birini
o'zgartirsangiz ikkinchisini ham o'zgartiring.
"""

import re
from collections.abc import Callable
from dataclasses import dataclass, field

from pptx.dml.color import RGBColor
from pptx.enum.text import MSO_ANCHOR, MSO_AUTO_SIZE, PP_ALIGN
from pptx.util import Emu, Pt

from . import text as fitting
from .kinds.before_after import AFTER, BEFORE
from .kinds.ending import THANKS as ENDING_TITLE
from .kinds.fill_blanks import SHOWN as BLANK_SHOWN
from .kinds.pros_cons import CONS, PROS
from .style import Style

ALIGN = {"left": PP_ALIGN.LEFT, "center": PP_ALIGN.CENTER, "right": PP_ALIGN.RIGHT}
MIN_FIT_PX = 24  # frontend `FIT_MIN_PX` (1920 px sahnada)
STAGE_PX = 1920
LIST_GAP = 0.2  # ro'yxat bandlari orasi (shrift o'lchamiga nisbatan)

DEFAULT_TITLES = {
    "plan": "Dars rejasi",
    "summary": "Xulosa",
    "did_you_know": "Bilasizmi?",
    "key_takeaway": "Asosiy fikr",
    "discussion": "Muhokama",
    "quiz": "Savollar",
    "true_false": "To'g'ri yoki noto'g'ri?",
    "fill_blanks": "Bo'sh joyni to'ldiring",
}

Value = str | list[str] | tuple[str, str | list[str]]  # matn | qatorlar | (sarlavha, tana)


@dataclass(frozen=True)
class Def:
    key: str
    role: str  # heading | text | accentText | muted
    font: str  # heading | body
    box: tuple[float, float, float, float]  # x, y, w, h (foiz)
    size: float  # slayd eniga nisbatan foiz
    weight: int
    align: str
    line_height: float
    value: Callable[[dict], Value]
    italic: bool = False
    list_kind: str | None = None  # bullet | number
    head_scale: float | None = None  # bor bo'lsa — (sarlavha, tana) elementi


@dataclass
class Resolved:
    box: tuple[float, float, float, float]
    visible: bool
    style: dict = field(default_factory=dict)


# --- Qiymat o'quvchilar ---


def _s(value) -> str:
    return value.strip() if isinstance(value, str) else ""


def _strings(value) -> list[str]:
    if not isinstance(value, list):
        return []
    out = []
    for item in value:
        text = _s(item.get("text") if isinstance(item, dict) else item)
        if text:
            out.append(text)
    return out


def _text(key: str, fallback: str = "") -> Callable[[dict], Value]:
    return lambda slide: _s(slide.get(key)) or fallback


def _lines(key: str) -> Callable[[dict], Value]:
    return lambda slide: _strings(slide.get(key))


def _item(slide: dict, key: str, index: int) -> dict:
    items = slide.get(key)
    if isinstance(items, list) and index < len(items) and isinstance(items[index], dict):
        return items[index]
    return {}


Box = tuple[float, float, float, float]
BODY: Box = (6, 24, 88, 68)


def _grid(cols: int, rows: int, count: int, area: Box = BODY, gap: float = 2) -> list[Box]:
    w = (area[2] - gap * (cols - 1)) / cols
    h = (area[3] - gap * (rows - 1)) / rows
    return [
        (
            round(area[0] + (i % cols) * (w + gap), 2),
            round(area[1] + (i // cols) * (h + gap), 2),
            round(w, 2),
            round(h, 2),
        )
        for i in range(count)
    ]


def _title(fallback: str = "") -> Def:
    return Def("title", "heading", "heading", (6, 6, 88, 14), 3.75, 700, "left", 1.15,
               _text("title", fallback))  # fmt: skip


def _items(kind: str, value: Callable[[dict], Value] | None = None) -> Def:
    return Def("items", "text", "body", BODY, 2.3, 400, "left", 1.35, value or _lines("items"),
               list_kind=kind)  # fmt: skip


def _card(key: str, box: Box, value: Callable[[dict], Value], *, role="text", size=2.4,
          head_scale=1.2) -> Def:  # fmt: skip
    return Def(key, role, "body", box, size, 400, "left", 1.3, value, head_scale=head_scale)


def _cards(count: int, boxes: list[Box]) -> list[Def]:
    def read(i):
        def value(slide):
            item = _item(slide, "items", i)
            return _s(item.get("title")), _s(item.get("text"))

        return value

    return [_card(f"card_{i + 1}", boxes[i], read(i)) for i in range(count)]


def _events(count: int, boxes: list[Box]) -> list[Def]:
    def read(i):
        def value(slide):
            event = _item(slide, "events", i)
            head = " — ".join(p for p in (_s(event.get("date")), _s(event.get("title"))) if p)
            return head, _s(event.get("text"))

        return value

    return [_card(f"event_{i + 1}", boxes[i], read(i), size=2) for i in range(count)]


def _steps(count: int, boxes: list[Box]) -> list[Def]:
    def read(i):
        def value(slide):
            step = _item(slide, "steps", i)
            title = _s(step.get("title"))
            return (f"{i + 1}. {title}" if title else ""), _s(step.get("text"))

        return value

    return [_card(f"step_{i + 1}", boxes[i], read(i), size=2) for i in range(count)]


def _column(slide: dict, i: int) -> dict:
    """`comparison_3` — `columns[i]`; `comparison_2` JSON'da `left` / `right`."""
    column = _item(slide, "columns", i)
    if column or i > 1:
        return column
    side = slide.get("left" if i == 0 else "right")
    return side if isinstance(side, dict) else {}


def _columns(count: int) -> list[Def]:
    def read(i):
        def value(slide):
            column = _column(slide, i)
            return _s(column.get("title")), _strings(column.get("items"))

        return value

    return [_card(f"col_{i + 1}", box, read(i)) for i, box in enumerate(_grid(count, 1, count))]


def _stats(count: int) -> list[Def]:
    def read(i):
        def value(slide):
            stat = _item(slide, "stats", i)
            body = "\n".join(p for p in (_s(stat.get("label")), _s(stat.get("text"))) if p)
            return _s(stat.get("value")), body

        return value

    return [
        _card(f"stat_{i + 1}", box, read(i), role="heading", size=2.2, head_scale=2.2)
        for i, box in enumerate(_grid(count, 1, count))
    ]


HALF = _grid(2, 1, 2)


def _side(key: str, box: Box, read: Callable[[dict], Value]) -> Def:
    return _card(key, box, read)


def _pros_cons(slide_key: str, title_key: str, box: Box, fallback: str) -> Def:
    """Sarlavha berilmasa — kind renderer'i va frontend `toSupported` dagi standart nom."""
    return _side(
        slide_key,
        box,
        lambda s: (_s(s.get(title_key)) or fallback, _strings(s.get(slide_key))),
    )


def _before_after(side: str, box: Box, fallback: str) -> Def:
    def value(slide):
        part = slide.get(side) if isinstance(slide.get(side), dict) else {}
        return _s(part.get("title")) or fallback, _strings(part.get("items"))

    return _side(side, box, value)


def _blanks(slide: dict) -> list[str]:
    """`fill_blanks` gaplari: 3 va undan ko'p `_` — bitta keng bo'sh joy (kind renderer'i kabi)."""
    return [re.sub(r"_{3,}", BLANK_SHOWN, s) for s in _strings(slide.get("sentences"))]


def _numbered(fallback: str, key: str, legacy: str | None = None) -> list[Def]:
    def value(slide: dict) -> Value:
        found = _strings(slide.get(key))
        return found or ([_s(slide.get(legacy))] if legacy and _s(slide.get(legacy)) else [])

    return [_title(fallback), _items("number", value)]


def _block(key, role, font, box, size, weight, align, lh, value, **kw) -> Def:
    return Def(key, role, font, box, size, weight, align, lh, value, **kw)


DEFS: dict[str, list[Def]] = {
    "title": [
        _block(
            "title", "heading", "heading", (8, 26, 84, 28), 5, 700, "center", 1.08, _text("title")
        ),
        _block(
            "subtitle",
            "text",
            "body",
            (12, 58, 76, 20),
            2.2,
            400,
            "center",
            1.25,
            _text("subtitle"),
        ),
    ],  # fmt: skip
    "ending": [
        _block(
            "title",
            "heading",
            "heading",
            (8, 26, 84, 28),
            5,
            700,
            "center",
            1.08,
            _text("title", ENDING_TITLE),
        ),
        _block(
            "description",
            "text",
            "body",
            (12, 58, 76, 20),
            2.2,
            400,
            "center",
            1.25,
            _text("description"),
        ),
    ],  # fmt: skip
    "plan": [_title(DEFAULT_TITLES["plan"]), _items("number")],
    "summary": [_title(DEFAULT_TITLES["summary"]), _items("number")],
    "points": [_title(), _items("bullet")],
    "subtitle_description": [
        _title(),
        _block(
            "subtitle",
            "accentText",
            "heading",
            (6, 24, 88, 10),
            2.6,
            600,
            "left",
            1.2,
            _text("subtitle"),
        ),
        _block(
            "description",
            "text",
            "body",
            (6, 38, 88, 54),
            2.1,
            400,
            "left",
            1.35,
            _text("description"),
        ),
    ],  # fmt: skip
    "definition": [
        _block("term", "heading", "heading", (6, 12, 88, 20), 4.5, 700, "left", 1.1, _text("term")),
        _block("text", "text", "body", (6, 36, 88, 52), 2.6, 400, "left", 1.35, _text("text")),
    ],  # fmt: skip
    "quote": [
        _block(
            "text",
            "heading",
            "heading",
            (10, 20, 80, 46),
            3.4,
            600,
            "center",
            1.25,
            _text("text"),
            italic=True,
        ),
        _block(
            "author",
            "accentText",
            "body",
            (10, 70, 80, 8),
            2.2,
            600,
            "center",
            1.2,
            _text("author"),
        ),
        _block(
            "source", "muted", "body", (10, 79, 80, 7), 1.6, 400, "center", 1.2, _text("source")
        ),
    ],  # fmt: skip
    "key_takeaway": [
        _title(DEFAULT_TITLES["key_takeaway"]),
        _block(
            "text", "heading", "heading", (8, 26, 84, 56), 3.4, 600, "center", 1.25, _text("text")
        ),
    ],  # fmt: skip
    "did_you_know": [
        _title(DEFAULT_TITLES["did_you_know"]),
        _block("text", "text", "body", (6, 26, 88, 52), 2.4, 400, "left", 1.35, _text("text")),
        _block("source", "muted", "body", (6, 82, 88, 8), 1.5, 400, "left", 1.2, _text("source")),
    ],  # fmt: skip
    "discussion": [
        _title(DEFAULT_TITLES["discussion"]),
        _block(
            "question",
            "heading",
            "heading",
            (6, 24, 88, 18),
            2.9,
            600,
            "left",
            1.2,
            _text("question"),
        ),
        _block(
            "prompts",
            "text",
            "body",
            (6, 46, 88, 46),
            2.1,
            400,
            "left",
            1.35,
            _lines("prompts"),
            list_kind="bullet",
        ),
    ],  # fmt: skip
    "cards_4": [_title(), *_cards(4, _grid(4, 1, 4))],
    "cards_2x2": [_title(), *_cards(4, _grid(2, 2, 4))],
    "cards_3": [_title(), *_cards(3, _grid(3, 1, 3))],
    "timeline": [_title(), *_events(6, _grid(3, 2, 6))],
    "vertical_timeline": [_title(), *_events(5, _grid(1, 5, 5, BODY, 1.5))],
    "process_steps": [_title(), *_steps(5, _grid(5, 1, 5))],
    "comparison_2": [_title(), *_columns(2)],
    "comparison_3": [_title(), *_columns(3)],
    "pros_cons": [
        _title(),
        _pros_cons("pros", "pros_title", HALF[0], PROS),
        _pros_cons("cons", "cons_title", HALF[1], CONS),
    ],
    "before_after": [
        _title(),
        _before_after("before", HALF[0], BEFORE),
        _before_after("after", HALF[1], AFTER),
    ],
    "person_profile": [
        Def("title", "heading", "heading", (6, 6, 88, 14), 3.75, 700, "left", 1.15, _text("name")),
        Def(
            "subtitle",
            "accentText",
            "heading",
            (6, 24, 88, 10),
            2.6,
            600,
            "left",
            1.2,
            lambda slide: " · ".join(
                part for part in (_s(slide.get("years")), _s(slide.get("role"))) if part
            ),
        ),
        Def(
            "items",
            "text",
            "body",
            (6, 38, 88, 54),
            2.3,
            400,
            "left",
            1.35,
            _lines("facts"),
            list_kind="bullet",
        ),
    ],  # fmt: skip
    "facts": [_title(), *_stats(4)],
    "statistics": [_title(), *_stats(4)],
    "quiz": _numbered(DEFAULT_TITLES["quiz"], "questions", "question"),
    "true_false": _numbered(DEFAULT_TITLES["true_false"], "statements"),
    "fill_blanks": [
        _title(DEFAULT_TITLES["fill_blanks"]),
        _items("number", _blanks),
    ],
}


def has_layout(slide_type: str, layouts: dict | None = None) -> bool:
    """Maket bilan chiziladigan tur. `layouts` berilgan bo'lsa (bo'sh `{}` ham) maket rejimi
    yoqiq: saqlangan maket shart emas — bo'lmasa standart joylar ishlatiladi (maket muharriri
    ham xuddi shuni ko'rsatadi). `None` — eski (kartali) chizish."""
    return layouts is not None and slide_type in DEFS


def resolve(definition: Def, saved: dict | None) -> Resolved:
    """Saqlangan sozlama + standart: yetishmagan maydonlar standartdan."""
    if not saved:
        return Resolved(definition.box, True)
    box = (saved["x"], saved["y"], saved["w"], saved["h"])
    return Resolved(box, saved.get("visible", True) is not False, saved.get("style") or {})


# --- Matn yig'ish ---


def _body_lines(body: str | list[str], kind: str | None) -> list[str]:
    if isinstance(body, str):
        return body.split("\n") if body else []
    if kind == "number":
        return [f"{i + 1}. {item}" for i, item in enumerate(body)]
    return [f"• {item}" for item in body]


def parts(definition: Def, slide: dict) -> tuple[str, list[str]]:
    """Elementning ko'rinadigan qismlari: (sarlavha, matn qatorlari)."""
    value = definition.value(slide)
    if isinstance(value, tuple):
        head, body = value
        return head, _body_lines(body, "bullet")
    if isinstance(value, list):
        return "", _body_lines(value, definition.list_kind)
    return "", _body_lines(value, None)


# --- Chizish ---


def _fit(
    head: str, lines: list[str], width_pt: float, height_pt: float, definition: Def,
    max_pt: float, min_pt: float, bold: bool, line_height: float,
) -> float:  # fmt: skip
    """Sarlavha va qatorlar qutiga sig'adigan eng katta o'lcham (pt); sig'masa — `min_pt`."""
    scale = definition.head_scale or 1.0
    gap = LIST_GAP if definition.list_kind or definition.head_scale else fitting.PARAGRAPH_GAP
    size = max_pt
    while size >= min_pt - 1e-6:
        need = 0.0
        if head:
            need += fitting.text_height([head], width_pt, size * scale, True, line_height, 0)
            if lines:
                need += size * gap
        if lines:
            need += fitting.text_height(lines, width_pt, size, bold, line_height, gap)
        if need <= height_pt + fitting.TOLERANCE:
            return size
        size -= fitting.STEP
    return min_pt


def notes_of(slide_type: str, slide_data: dict) -> str | None:
    """Ma'ruzachi izohi: `fill_blanks` javoblari (kind renderer'i bilan bir xil)."""
    if slide_type != "fill_blanks":
        return None
    sentences = slide_data.get("sentences") or []
    answers = [
        f"{i}. {item['answer']}"
        for i, item in enumerate(sentences, start=1)
        if isinstance(item, dict) and item.get("answer")
    ]
    return "Javoblar: " + "; ".join(answers) if answers else None


# Vaqt chizig'i turlari: matn elementlari yoniga chiziq va nuqtalar (frontend `connectors`
# bilan bir xil). Kartalar/ramkalar chizilmaydi.
TIMELINES = ("timeline", "vertical_timeline")
LINE_W = 0.16  # chiziq qalinligi, slayd eniga nisbatan foiz (frontend `strokeWidth`, ~3 px)
DOT_W = 1.3  # slayd eniga nisbatan foiz


def connectors(slide_type: str, boxes: list[Box]) -> tuple[list[tuple], list[tuple]]:
    """Ko'rinadigan voqea qutilari → (chiziqlar `(x1, y1, x2, y2)`, nuqtalar `(x, y)`), foizda."""
    if not boxes:
        return [], []
    if slide_type == "vertical_timeline":
        x = min(b[0] for b in boxes) - 1.6
        lines = [(x, boxes[0][1] + 1.8, x, boxes[-1][1] + 1.8)] if len(boxes) > 1 else []
        return lines, [(x, b[1] + 1.8) for b in boxes]
    rows: dict[float, list[Box]] = {}
    for box in boxes:
        rows.setdefault(round(box[1], 1), []).append(box)
    lines, dots = [], []
    for row in rows.values():
        y = row[0][1] - 1.2
        lines.append((min(b[0] for b in row), y, max(b[0] + b[2] for b in row), y))
        dots += [(b[0] + 0.7, y) for b in row]
    return lines, dots


def _draw_connectors(slide, slide_type: str, boxes: list[Box], style: Style,
                     width: int, height: int) -> None:  # fmt: skip
    from pptx.enum.shapes import MSO_CONNECTOR, MSO_SHAPE

    lines, dots = connectors(slide_type, boxes)
    color = RGBColor.from_string(style.accent.lstrip("#").upper())
    for x1, y1, x2, y2 in lines:
        line = slide.shapes.add_connector(
            MSO_CONNECTOR.STRAIGHT,
            int(width * x1 / 100), int(height * y1 / 100),
            int(width * x2 / 100), int(height * y2 / 100),
        )  # fmt: skip
        line.line.color.rgb = color
        line.line.width = int(width * LINE_W / 100)
        line.name = "timeline-line"
    size = int(width * DOT_W / 100)
    for x, y in dots:
        dot = slide.shapes.add_shape(
            MSO_SHAPE.OVAL, int(width * x / 100) - size // 2, int(height * y / 100) - size // 2,
            size, size,
        )  # fmt: skip
        dot.fill.solid()
        dot.fill.fore_color.rgb = color
        dot.line.fill.background()
        dot.shadow.inherit = False
        dot.name = "timeline-dot"


def draw(slide, slide_data: dict, slide_type: str, layouts: dict | None, style: Style,
         width: int, height: int) -> None:  # fmt: skip
    """Slaydga faqat matn elementlarini maketga ko'ra chizadi."""
    width_pt = Emu(width).pt
    saved_layout = (layouts or {}).get(slide_type) or {}
    marked: list[Box] = []
    for definition in DEFS[slide_type]:
        placed = resolve(definition, saved_layout.get(definition.key))
        if not placed.visible:
            continue
        head, lines = parts(definition, slide_data)
        if not head.strip() and not lines:
            continue
        _text_box(slide, definition, placed, head, lines, style, width, height, width_pt)
        if slide_type in TIMELINES and definition.key.startswith("event_"):
            marked.append(placed.box)
    if marked:
        _draw_connectors(slide, slide_type, marked, style, width, height)


def _role_color(role: str, style: Style) -> str:
    return {
        "heading": style.heading_color,
        "text": style.text,
        "accentText": style.accent_text(),
        "muted": style.muted,
    }[role]


def _text_box(slide, definition: Def, placed: Resolved, head: str, lines: list[str],
              style: Style, width: int, height: int, width_pt: float) -> None:  # fmt: skip
    st = placed.style
    x, y, w, h = placed.box
    box_w, box_h = int(width * w / 100), int(height * h / 100)
    shape = slide.shapes.add_textbox(
        int(width * x / 100), int(height * y / 100), max(box_w, 1), max(box_h, 1)
    )
    shape.name = f"el-{definition.key}"
    frame = shape.text_frame
    frame.word_wrap = True
    frame.auto_size = MSO_AUTO_SIZE.NONE
    frame.margin_left = frame.margin_right = frame.margin_top = frame.margin_bottom = 0
    frame.vertical_anchor = MSO_ANCHOR.TOP

    weight = st.get("fontWeight", definition.weight)
    bold = weight >= 600
    italic = st.get("fontStyle", "italic" if definition.italic else "normal") == "italic"
    align = st.get("textAlign", definition.align)
    line_height = st.get("lineHeight", definition.line_height)
    font = st.get("fontFamily") or (
        style.heading_font if definition.font == "heading" else style.body_font
    )
    color = st.get("color") or _role_color(definition.role, style)
    color = color.lstrip("#").upper()

    max_pt = st.get("fontSize", definition.size) / 100 * width_pt
    min_pt = max_pt if st.get("autoFit") is False else min(MIN_FIT_PX / STAGE_PX * width_pt, max_pt)
    size = _fit(head, lines, Emu(box_w).pt, Emu(box_h).pt, definition, max_pt, min_pt, bold,
                line_height)  # fmt: skip

    gap = LIST_GAP if definition.list_kind or definition.head_scale else fitting.PARAGRAPH_GAP
    scale = definition.head_scale or 1.0
    rows = ([(head, size * scale, True)] if head else []) + [(line, size, bold) for line in lines]
    for index, (value, pt, is_bold) in enumerate(rows):
        paragraph = frame.paragraphs[0] if index == 0 else frame.add_paragraph()
        paragraph.alignment = ALIGN[align]
        paragraph.line_spacing = Pt(pt * line_height)
        if index < len(rows) - 1:
            paragraph.space_after = Pt(size * gap)
        run = paragraph.add_run()
        run.text = value
        run.font.size = Pt(pt)
        run.font.bold = is_bold
        run.font.italic = italic
        run.font.name = font
        run.font.color.rgb = RGBColor.from_string(color)
