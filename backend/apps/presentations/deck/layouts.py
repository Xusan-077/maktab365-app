"""HTML slayd elementlari maketi: `{slide_type: {element_key: {x, y, w, h, visible, style}}}`.

Koordinatalar slayd o'lchamiga nisbatan foizda (0–100). Matn uslubi — `style`. Tur va element
kalitlari frontend registry'sida (`lib/presentations/slide-renderer/layout.ts`); server faqat
shaklni va chegaralarni tekshiradi (noma'lum kalit rad etilmaydi — registry kengayganda eski
server buzilmasin).

Tur fonlari (`clean_backgrounds`) — alohida `slide_backgrounds`: maket elementlari bilan
aralashmasligi uchun.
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


# --- Slayd turi foni: `{slide_type: {mode, …, overlay}}` ---

BG_MODES = ("template", "image", "color", "gradient")
BG_FITS = ("cover", "contain")
BG_REF = re.compile(r"^(title|content|slide_[1-9][0-9]?)$")  # shablon fonlari; `slide_N` — N-slayd
# `admin/uploads/` (kind=image) qaytargan yo'l: `images/<nom>-<8 hex>.<jpg|png|webp>`.
IMAGE_PATH = re.compile(r"^images/[a-z0-9][a-z0-9._-]{0,120}\.(jpg|jpeg|png|webp)$")


def _bg_color(value, path: str) -> str:
    if not isinstance(value, str) or not HEX.match(value):
        raise LayoutError(path, "invalid_color")
    return value.upper()


def _background(bg, path: str) -> dict:
    if not isinstance(bg, dict):
        raise LayoutError(path, "invalid")
    mode = bg.get("mode")
    if mode not in BG_MODES:
        raise LayoutError(f"{path}.mode", "invalid")
    out: dict = {"mode": mode}
    allowed = {"mode", "overlay", "url"}  # `url` — API javobida qo'shiladigan, saqlanmaydi
    if mode == "template":
        allowed.add("ref")
        if not isinstance(bg.get("ref"), str) or not BG_REF.match(bg["ref"]):
            raise LayoutError(f"{path}.ref", "invalid")
        out["ref"] = bg["ref"]
    elif mode == "image":
        allowed |= {"path", "fit", "surface"}
        image = bg.get("path")
        if not isinstance(image, str) or not IMAGE_PATH.match(image):
            raise LayoutError(f"{path}.path", "invalid")
        out["path"] = image
        fit = bg.get("fit", "cover")
        if fit not in BG_FITS:
            raise LayoutError(f"{path}.fit", "invalid")
        out["fit"] = fit
        if bg.get("surface") is not None:
            out["surface"] = _bg_color(bg["surface"], f"{path}.surface")
    elif mode == "color":
        allowed.add("color")
        out["color"] = _bg_color(bg.get("color"), f"{path}.color")
    else:
        allowed |= {"from", "to", "angle"}
        out["from"] = _bg_color(bg.get("from"), f"{path}.from")
        out["to"] = _bg_color(bg.get("to"), f"{path}.to")
        out["angle"] = round(_number(bg.get("angle", 180), f"{path}.angle", 0, 360))
    unknown = set(bg) - allowed
    if unknown:
        raise LayoutError(f"{path}.{sorted(unknown)[0]}", "unknown_field")
    if bg.get("overlay") is not None:
        overlay = bg["overlay"]
        if not isinstance(overlay, dict):
            raise LayoutError(f"{path}.overlay", "invalid")
        extra = set(overlay) - {"color", "opacity"}
        if extra:
            raise LayoutError(f"{path}.overlay.{sorted(extra)[0]}", "unknown_field")
        opacity = round(_number(overlay.get("opacity"), f"{path}.overlay.opacity", 0, 1), 3)
        out["overlay"] = {"color": _bg_color(overlay.get("color"), f"{path}.overlay.color"),
                          "opacity": opacity}  # fmt: skip
    return out


def clean_backgrounds(backgrounds) -> dict:
    """Tur fonlarini tekshiradi va normallashtiradi; xatoda `LayoutError`."""
    if not isinstance(backgrounds, dict):
        raise LayoutError("", "invalid")
    if len(backgrounds) > MAX_TYPES:
        raise LayoutError("", "too_many")
    out: dict = {}
    for slide_type, bg in backgrounds.items():
        if not isinstance(slide_type, str) or not KEY.match(slide_type):
            raise LayoutError(str(slide_type), "invalid_key")
        out[slide_type] = _background(bg, slide_type)
    return out


def background_surface(bg: dict | None, theme_surfaces: dict[str, str]) -> str | None:
    """Fon (ustiga qoraytirish qatlami bilan) o'rtacha rangi `RRGGBB`; aniqlab bo'lmasa `None`
    (masalan, `surface` berilmagan rasm) — u holda slayd turining odatiy foni olinadi.
    Frontend `slide-renderer/background.ts` `backgroundSurface` bilan bir xil."""
    from .style import mix

    if not bg:
        return None
    mode = bg.get("mode")
    if mode == "template":
        base = theme_surfaces.get(bg.get("ref", ""))
    elif mode == "color":
        base = bg["color"].lstrip("#").upper()
    elif mode == "gradient":
        base = mix(bg["from"].lstrip("#"), bg["to"].lstrip("#"), 0.5)
    else:
        surface = bg.get("surface")
        base = surface.lstrip("#").upper() if surface else None
    overlay = bg.get("overlay")
    if base and overlay:
        base = mix(base, overlay["color"].lstrip("#"), overlay["opacity"])
    return base


def theme_refs(html_theme: dict | None) -> set[str]:
    """Shu shablonda bor fon nomlari: `title`, `content` va qo'shimcha `slide_N`."""
    refs = {"title", "content"}
    refs |= {e["id"] for e in (html_theme or {}).get("extras") or [] if isinstance(e, dict)}
    return refs


def theme_surfaces(html_theme: dict | None, backgrounds: dict[str, str]) -> dict[str, str]:
    """`surfaces()` + qo'shimcha fonlarning o'rtacha rangi (`slide_N`)."""
    out = dict(backgrounds)
    for extra in (html_theme or {}).get("extras") or []:
        value = extra.get("surface") if isinstance(extra, dict) else None
        if isinstance(value, str) and re.fullmatch(r"[0-9a-fA-F]{6}", value):
            out[extra["id"]] = value.upper()
    return out


def copy_backgrounds(source: dict | None, refs: set[str] | None = None) -> dict:
    """Avtomatik to'ldirishda ko'chiriladigan fonlar: shablon foni, rang va gradient. O'z rasm
    ko'chirilmaydi (u boshqa shablonning rasmi — qo'lda nusxalashda ogohlantirib olinadi).
    `refs` berilsa, shu shablonda yo'q fon slaydi (`slide_5`) turning odatiy foniga almashadi."""
    out = {}
    for slide_type, bg in (source or {}).items():
        if bg.get("mode") == "image":
            continue
        if bg.get("mode") == "template" and refs is not None and bg.get("ref") not in refs:
            bg = {**bg, "ref": background_kind(slide_type)}
        out[slide_type] = bg
    return clean_backgrounds(out)


# --- Avtomatik to'ldirish: asosiy shablon maketi → yangi shablon ---

MIN_CONTRAST = 4.5  # WCAG AA (oddiy matn)
NEUTRAL_SATURATION = 0.2  # undan past — kulrang/oq/qora (matn rangi), yuqori — urg'u rangi
EXTREME = (0.2, 0.85)  # ochlik shundan tashqarida — to'q/och matn rangi (urg'u emas)
TONE_THRESHOLD = 0.4  # fon yorqinligi shundan past — qorong'i fon, och matn (`settings.guess_tone`)
# Fon rasmi/hisoblangan tema yo'q bo'lsa: `design.text_tone` dan taxminiy fon.
PROXY_SURFACE = {"light": "1F2937", "dark": "F5F5F5"}


def background_kind(slide_type: str) -> str:
    """Slayd turi qaysi fonda turadi (frontend `backgroundOf` bilan bir xil)."""
    return "title" if slide_type in ("title", "ending") else "content"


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


def autofill(
    source: dict, backgrounds: dict[str, str], overrides: dict[str, str] | None = None
) -> dict:
    """Asosiy shablon maketining nusxasi: joylashuv, shrift va o'lcham o'zgarmaydi, matn
    ranglari yangi fonga (`backgrounds` — `surfaces()`) moslanadi. `overrides` — o'z foni bor
    turlar uchun shu fonning rangi (`background_surface`)."""
    out: dict = {}
    for slide_type, elements in (source or {}).items():
        surface = (overrides or {}).get(slide_type) or backgrounds.get(background_kind(slide_type))
        copied = copy.deepcopy(elements)
        for element in copied.values():
            color = (element.get("style") or {}).get("color")
            if color and surface:
                element["style"]["color"] = readable_color(color, surface)
        out[slide_type] = copied
    return clean(out)
