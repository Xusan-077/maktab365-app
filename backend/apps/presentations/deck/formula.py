"""LaTeX formula → shaffof PNG (matplotlib mathtext), matn rangida.

PPTX'ga rasm bo'lib qo'yiladi: PowerPoint, LibreOffice va PDF'da bir xil ko'rinadi (OMML'ni
LibreOffice to'liq chizmaydi). Rasm `size_pt` o'lchamda, 300 dpi: slaydga shu o'lchamda
qo'yilsa belgi balandligi oddiy matndagi `size_pt` bilan teng bo'ladi.

Faqat mathtext qo'llaydigan qism: `\\frac`, `\\sqrt`, `^`, `_`, `\\alpha`…, `\\sum`, `\\int`,
`\\left( \\right)`, `\\mathrm{}`. `\\begin{…}` (matritsa, tenglamalar tizimi) yo'q.
"""

import io
import threading
from dataclasses import dataclass
from functools import lru_cache

DPI = 300
_LOCK = threading.Lock()  # matplotlib holati (rcParams) global
FONTSET = "dejavusans"


def _wrap(latex: str) -> str:
    return f"${latex.strip()}$"


@lru_cache(maxsize=1)
def _parser():
    from matplotlib.mathtext import MathTextParser

    return MathTextParser("path")


def formula_error(latex: str) -> str | None:
    """Noto'g'ri formula bo'lsa xato kodi (`invalid_formula`), to'g'ri bo'lsa None."""
    text = latex.strip()
    if not text:
        return "required"
    if "$" in text:
        return "invalid_formula"  # `$…$` ni tizim o'zi qo'shadi
    try:
        import matplotlib

        with _LOCK, matplotlib.rc_context({"mathtext.fontset": FONTSET}):
            _parser().parse(_wrap(text), dpi=72)
    except Exception:  # noqa: BLE001 — pyparsing/ValueError: har qanday sintaksis xatosi
        return "invalid_formula"
    return None


@dataclass(frozen=True)
class FormulaImage:
    png: bytes
    width_pt: float
    height_pt: float


@lru_cache(maxsize=256)
def render_formula(latex: str, color: str, size_pt: float) -> FormulaImage:
    """`color` — `RRGGBB`. Natija o'lchami pt'da (slaydga shu o'lchamda qo'yiladi)."""
    import matplotlib

    matplotlib.use("Agg", force=False)
    from matplotlib.backends.backend_agg import FigureCanvasAgg
    from matplotlib.figure import Figure

    with _LOCK, matplotlib.rc_context({"mathtext.fontset": FONTSET}):
        figure = Figure(figsize=(0.01, 0.01), dpi=DPI)
        FigureCanvasAgg(figure)
        figure.text(0, 0, _wrap(latex), fontsize=size_pt, color=f"#{color}")
        out = io.BytesIO()
        figure.savefig(out, dpi=DPI, transparent=True, bbox_inches="tight", pad_inches=0.03)
    data = out.getvalue()

    from PIL import Image

    with Image.open(io.BytesIO(data)) as image:
        width, height = image.size
    return FormulaImage(data, width * 72 / DPI, height * 72 / DPI)
