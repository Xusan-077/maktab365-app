"""Dastur kodi: monospace, bo'shliqlar va qatorlar aynan saqlanadi (o'ralmaydi). Shrift
eng uzun qator va qatorlar soniga qarab tanlanadi."""

from typing import Annotated, Literal

from pydantic import AfterValidator, StringConstraints
from pydantic_core import PydanticCustomError

from .. import typography as typo
from ..canvas import Canvas
from ..geometry import Box
from . import Heading, Strict, optional_text, text

NAME = "code"
BACKGROUND = "content"
MAX_LINES = 16
MAX_LINE = 64
FONT = "Courier New"  # LibreOffice'da metrikasi bir xil Liberation Mono bilan almashadi
CHAR_EM = 0.6
LINE = 1.2
PANEL, INK, LABEL = "1E2430", "E6EAF0", "9AA4B5"  # kod paneli doim qorong'i
# HTML tozalashdan o'tmaydigan maydonlar (`validate.py`): kodda `<` va `>` oddiy belgi.
RAW_FIELDS = ("code",)


def normalize(value: str) -> str:
    lines = value.replace("\r\n", "\n").replace("\r", "\n").replace("\t", "    ").split("\n")
    lines = [line.rstrip() for line in lines]
    while lines and not lines[0]:
        lines.pop(0)
    while lines and not lines[-1]:
        lines.pop()
    return "\n".join(lines)


def _check(value: str) -> str:
    value = normalize(value)
    if not value:
        raise PydanticCustomError("missing", "Kod bo'sh")
    lines = value.split("\n")
    if len(lines) > MAX_LINES:
        raise PydanticCustomError("too_many_lines", "Qatorlar ko'p")
    if any(len(line) > MAX_LINE for line in lines):
        raise PydanticCustomError("line_too_long", "Qator uzun")
    return value


Code = Annotated[str, StringConstraints(max_length=MAX_LINES * (MAX_LINE + 1)),
                 AfterValidator(_check)]  # fmt: skip


class Schema(Strict):
    type: Literal["code"]
    title: Heading
    language: text(20) | None = None
    code: Code
    text: optional_text(160) = None


SAMPLE = {
    "type": "code",
    "title": "Python: sonlar yig'indisi",
    "language": "Python",
    "code": "def total(numbers):\n    result = 0\n    for n in numbers:\n        result += n\n"
    "    return result\n\nprint(total([3, 5, 8]))  # 16",
    "text": "Funksiya ro'yxatdagi barcha sonlarni qo'shib, natijani qaytaradi.",
}


def render(ctx: Canvas, slide: dict) -> None:
    body = ctx.heading(slide["title"])
    style = ctx.style
    note = slide.get("text")
    note_h = min(0.1, body.h * 0.17) if note else 0
    panel = Box(body.x, body.y, body.w, body.h - (note_h + 0.02 if note else 0))
    ctx.card(panel, PANEL, alpha=None, radius=0.03)
    # Bo'sh qator ham bir qator balandligida turishi uchun bitta bo'shliq.
    lines = [line or " " for line in slide["code"].split("\n")]
    label_h = 0.05 if slide.get("language") else 0
    if label_h:
        ctx.text(Box(panel.x + 0.02 / ctx.aspect, panel.y + 0.01, panel.w * 0.5, label_h),
                 slide["language"], max_pt=typo.FLOOR, min_pt=typo.FLOOR, bold=True, color=LABEL,
                 font=FONT)  # fmt: skip
    inner = panel.shrink(0.03 / ctx.aspect, 0.03)
    inner = Box(inner.x, inner.y + label_h, inner.w, inner.h - label_h)
    longest = max(len(line) for line in lines) or 1
    inset = 2 * ctx._inset() / 12700  # pt
    width_pt = inner.w * ctx.width / 12700 - inset
    height_pt = inner.h * ctx.height / 12700 - inset
    size = min(width_pt / (longest * CHAR_EM * 1.04), height_pt / (len(lines) * LINE * 1.08))
    size = min(size, ctx.pt(22))
    # `ctx.text` `fixed` rejimida o'lchamni pt'da oladi (7.5" shkalasida): qaytadan bo'lamiz.
    ctx.text(
        inner,
        lines,
        max_pt=size / ctx.scale,
        min_pt=size / ctx.scale,
        color=INK,
        font=FONT,
        fixed=True,
    )
    if note:
        box = Box(body.x, body.bottom - note_h, body.w, note_h)
        ctx.card(box)
        ctx.text(
            box.shrink(0.02 / ctx.aspect, 0.008),
            note,
            max_pt=typo.BODY_MAX,
            min_pt=typo.FLOOR,
            color=style.card_text,
            anchor="middle",
        )
