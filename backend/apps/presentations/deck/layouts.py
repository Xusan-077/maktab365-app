"""HTML slayd elementlari maketi: `{slide_type: {element_key: {x, y, w, h, visible, style}}}`.

Koordinatalar slayd o'lchamiga nisbatan foizda (0–100). Matn uslubi — `style`. Tur va element
kalitlari frontend registry'sida (`lib/presentations/slide-renderer/layout.ts`); server faqat
shaklni va chegaralarni tekshiradi (noma'lum kalit rad etilmaydi — registry kengayganda eski
server buzilmasin).
"""

import copy
import re

HEX = re.compile(r"^#[0-9a-fA-F]{6}$")
ALIGN = {"left", "center", "right"}
KEY = re.compile(r"^[a-z][a-z0-9_]{0,39}$")
MAX_TYPES = 80
MAX_ELEMENTS = 40
FONT_SIZE = (0.5, 20.0)  # slayd eniga nisbatan %; 1920px sahnada 10–384 px
LINE_HEIGHT = (0.8, 3.0)
FONT_FAMILY_MAX = 60
BOX = ("x", "y", "w", "h")


class LayoutError(ValueError):
    """`path` — nuqtali yo'l (`title.card_1.x`), `code` — barqaror kalit."""

    def __init__(self, path: str, code: str):
        super().__init__(f"{path}:{code}")
        self.path = path
        self.code = code


def _number(value, path: str, low: float, high: float) -> float:
    if isinstance(value, bool) or not isinstance(value, int | float):
        raise LayoutError(path, "not_a_number")
    if not low <= value <= high:
        raise LayoutError(path, "out_of_range")
    return float(value)


def _style(style, path: str) -> dict:
    if not isinstance(style, dict):
        raise LayoutError(path, "invalid")
    out: dict = {}
    for key, value in style.items():
        here = f"{path}.{key}"
        if key == "fontFamily":
            if not isinstance(value, str) or not 0 < len(value) <= FONT_FAMILY_MAX:
                raise LayoutError(here, "invalid")
            out[key] = value
        elif key == "fontSize":
            out[key] = _number(value, here, *FONT_SIZE)
        elif key == "lineHeight":
            out[key] = _number(value, here, *LINE_HEIGHT)
        elif key == "color":
            if not isinstance(value, str) or not HEX.match(value):
                raise LayoutError(here, "invalid_color")
            out[key] = value.upper()
        elif key == "fontWeight":
            if value not in (300, 400, 500, 600, 700, 800, 900):
                raise LayoutError(here, "invalid")
            out[key] = value
        elif key == "fontStyle":
            if value not in ("normal", "italic"):
                raise LayoutError(here, "invalid")
            out[key] = value
        elif key == "textAlign":
            if value not in ALIGN:
                raise LayoutError(here, "invalid")
            out[key] = value
        elif key == "autoFit":
            if not isinstance(value, bool):
                raise LayoutError(here, "invalid")
            out[key] = value
        else:
            raise LayoutError(here, "unknown_field")
    return out


def _element(element, path: str) -> dict:
    if not isinstance(element, dict):
        raise LayoutError(path, "invalid")
    out: dict = {}
    for key in BOX:
        if key not in element:
            raise LayoutError(f"{path}.{key}", "required")
        out[key] = round(_number(element[key], f"{path}.{key}", 0, 100), 3)
    if out["w"] < 1 or out["h"] < 1:
        raise LayoutError(path, "too_small")
    if out["x"] + out["w"] > 100.001 or out["y"] + out["h"] > 100.001:
        raise LayoutError(path, "out_of_bounds")
    visible = element.get("visible", True)
    if not isinstance(visible, bool):
        raise LayoutError(f"{path}.visible", "invalid")
    out["visible"] = visible
    if "style" in element:
        out["style"] = _style(element["style"], f"{path}.style")
    unknown = set(element) - {*BOX, "visible", "style"}
    if unknown:
        raise LayoutError(f"{path}.{sorted(unknown)[0]}", "unknown_field")
    return out


def clean(layouts) -> dict:
    """Tekshiradi va normallashtiradi; xatoda `LayoutError`."""
    if not isinstance(layouts, dict):
        raise LayoutError("", "invalid")
    if len(layouts) > MAX_TYPES:
        raise LayoutError("", "too_many")
    out: dict = {}
    for slide_type, elements in layouts.items():
        if not isinstance(slide_type, str) or not KEY.match(slide_type):
            raise LayoutError(str(slide_type), "invalid_key")
        if not isinstance(elements, dict) or len(elements) > MAX_ELEMENTS:
            raise LayoutError(slide_type, "invalid")
        cleaned = {}
        for key, element in elements.items():
            if not isinstance(key, str) or not KEY.match(key):
                raise LayoutError(f"{slide_type}.{key}", "invalid_key")
            cleaned[key] = _element(element, f"{slide_type}.{key}")
        if cleaned:
            out[slide_type] = cleaned
    return out


# --- Avtomatik to'ldirish: asosiy shablon maketi → yangi shablon ---

MIN_CONTRAST = 4.5  # WCAG AA (oddiy matn)
NEUTRAL_SATURATION = 0.2  # undan past — kulrang/oq/qora (matn rangi), yuqori — urg'u rangi
EXTREME = (0.2, 0.85)  # ochlik shundan tashqarida — to'q/och matn rangi (urg'u emas)
TONE_THRESHOLD = 0.4  # fon yorqinligi shundan past — qorong'i fon, och matn (`settings.guess_tone`)
# Fon rasmi/hisoblangan tema yo'q bo'lsa: `design.text_tone` dan taxminiy fon.
PROXY_SURFACE = {"light": "1F2937", "dark": "F5F5F5"}


def background_kind(slide_type: str) -> str:
    """Slayd turi qaysi fonda turadi (frontend `backgroundOf` bilan bir xil)."""
    return "title" if slide_type == "title" else "content"


def tone_of(surface: str) -> str:
    """Fon rangi (yorqinligi) → matn toni: qorong'i fonda `light`, och fonda `dark`."""
    from .style import luminance

    return "light" if luminance(surface) < TONE_THRESHOLD else "dark"


def surfaces(html_theme: dict | None, design: dict | None) -> dict[str, str]:
    """Titul va oddiy slayd foni rangi (`RRGGBB`). Birinchi manba — tayyor tema: fon rasmining
    xavfsiz hudud ichidagi o'rtacha rangi (`html_theme.<tur>.surface`, LibreOffice chizgan
    rasmdan). Tema bo'lmasa — yuklashda fon rasmi/rangidan aniqlangan `design.text_tone`."""
    out: dict[str, str] = {}
    for kind in ("title", "content"):
        part = (html_theme or {}).get(kind)
        value = part.get("surface") if isinstance(part, dict) else None
        if isinstance(value, str) and re.fullmatch(r"[0-9a-fA-F]{6}", value):
            out[kind] = value.upper()
        else:
            tone = ((design or {}).get("text_tone") or {}).get(kind) or "dark"
            out[kind] = PROXY_SURFACE["light" if tone == "light" else "dark"]
    return out


def tones(backgrounds: dict[str, str]) -> dict[str, str]:
    return {kind: tone_of(color) for kind, color in backgrounds.items()}


def readable_color(color: str, surface: str) -> str:
    """Matn rangi (`#RRGGBB`) fonda (`RRGGBB`) o'qilsa — o'zi; aks holda moslangani. Urg'u rangi
    (to'yingan) tusini saqlab ochlik bo'yicha suriladi; kulrang/oq/qora — oq yoki to'qdan
    kontrasti yuqorisi."""
    from .style import DARK_TEXT, LIGHT_TEXT, contrast, hls, luminance, with_lightness

    value = color.lstrip("#").upper()
    if contrast(value, surface) >= MIN_CONTRAST:
        return f"#{value}"
    _hue, light, saturation = hls(value)
    if saturation >= NEUTRAL_SATURATION and EXTREME[0] < light < EXTREME[1]:
        step = -0.04 if luminance(surface) >= TONE_THRESHOLD else 0.04
        for _ in range(25):
            light = min(max(light + step, 0.0), 1.0)
            candidate = with_lightness(value, light, light)
            if contrast(candidate, surface) >= MIN_CONTRAST:
                return f"#{candidate}"
    best = max((LIGHT_TEXT, DARK_TEXT), key=lambda text: contrast(text, surface))
    return f"#{best}"


def autofill(source: dict, backgrounds: dict[str, str]) -> dict:
    """Asosiy shablon maketining nusxasi: joylashuv, shrift va o'lcham o'zgarmaydi, matn
    ranglari yangi fonga (`backgrounds` — `surfaces()`) moslanadi."""
    out: dict = {}
    for slide_type, elements in (source or {}).items():
        surface = backgrounds.get(background_kind(slide_type))
        copied = copy.deepcopy(elements)
        for element in copied.values():
            color = (element.get("style") or {}).get("color")
            if color and surface:
                element["style"]["color"] = readable_color(color, surface)
        out[slide_type] = copied
    return clean(out)
