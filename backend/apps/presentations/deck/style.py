"""Ranglar va shriftlar: shablon temasidan, tema standart (Office) bo'lsa — shablon shakllaridan.

Canva eksporti temani o'zgartirmaydi (Calibri, ko'k accent) — haqiqiy ranglar slayddagi shakl
va matnlarda. Shuning uchun tema standart bo'lsa ranglar fon manbasidagi (Canva slaydi yoki
maket) matn va to'ldirish ranglaridan, shriftlar — eng katta va eng ko'p ishlatilgan matndan.

Matn rangi admin belgilagan ohangga (`light` — och matn, to'q fon; `dark` — to'q matn) mos.
"""

import colorsys
import re
from collections import Counter
from dataclasses import dataclass, replace

from pptx.opc.constants import RELATIONSHIP_TYPE as RT
from pptx.oxml.ns import qn

from ..pptx_rules import parse_part_xml

DEFAULT_ACCENTS = {"4F81BD", "4472C4", "156082", "5B9BD5", "0F6FC6", "1CADE4"}
DEFAULT_FONTS = {"calibri", "calibri light", "aptos", "aptos display", "arial", ""}
WEIGHTS = re.compile(
    r"\s+(thin|extra[- ]?light|light|regular|book|medium|semi[- ]?bold|demi[- ]?bold|bold|"
    r"extra[- ]?bold|black|heavy)$",
    re.IGNORECASE,
)
FALLBACK_ACCENT = "2563EB"
DARK_TEXT = "1F2937"
LIGHT_TEXT = "FFFFFF"


# --- Rang yordamchilari ---


def rgb(value: str) -> tuple[float, float, float]:
    return tuple(int(value[i : i + 2], 16) / 255 for i in (0, 2, 4))  # type: ignore[return-value]


def hex_of(r: float, g: float, b: float) -> str:
    return "".join(f"{round(max(0.0, min(1.0, c)) * 255):02X}" for c in (r, g, b))


def luminance(value: str) -> float:
    def channel(c: float) -> float:
        return c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4

    r, g, b = (channel(c) for c in rgb(value))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def contrast(one: str, two: str) -> float:
    """WCAG kontrast nisbati (1–21)."""
    high, low = sorted((luminance(one), luminance(two)), reverse=True)
    return (high + 0.05) / (low + 0.05)


def mix(color: str, other: str, amount: float) -> str:
    """`amount` — `other` ulushi."""
    a, b = rgb(color), rgb(other)
    return hex_of(*(x + (y - x) * amount for x, y in zip(a, b, strict=True)))


def hls(value: str) -> tuple[float, float, float]:
    return colorsys.rgb_to_hls(*rgb(value))


def with_lightness(value: str, low: float, high: float) -> str:
    h, light, s = hls(value)
    return hex_of(*colorsys.hls_to_rgb(h, min(max(light, low), high), s))


def readable_on(fill: str) -> str:
    return DARK_TEXT if luminance(fill) > 0.42 else LIGHT_TEXT


def family(name: str) -> str:
    """«Inter Semi-Bold» → «Inter» (qalinlik shrift oilasidan emas, `b` bilan beriladi)."""
    return WEIGHTS.sub("", (name or "").strip()) or name


@dataclass(frozen=True)
class Style:
    heading_font: str
    body_font: str
    text: str  # fondagi asosiy matn
    muted: str  # fondagi ikkinchi darajali matn
    accent: str
    accent2: str
    on_accent: str
    card: str
    card_alpha: int | None  # foiz (100 — shaffof emas), None — to'liq
    card_text: str
    card_muted: str
    tone: str
    heading: str = ""  # slayd sarlavhasi rangi; bo'sh — `text`
    border: str | None = None  # karta chegarasi rangi
    border_pt: float = 0.0  # karta chegarasi qalinligi; 0 — chegarasiz

    @property
    def heading_color(self) -> str:
        return self.heading or self.text

    def accent_text(self) -> str:
        """Fonda ajratilgan matn rangi (sana, atama): to'q ohangda — to'qlashgan accent."""
        if self.tone == "light":
            # Och matnli fon odatda o'rta yoki to'q: rangli matn singib ketadi — asosiy matn rangi.
            return self.text
        return with_lightness(self.accent, 0.18, 0.42)


# --- Manbadan yig'ish ---


@dataclass
class Palette:
    """Fon manbasidagi (maket/slayd) ranglar va shriftlar."""

    fills: Counter
    light_text: Counter
    dark_text: Counter
    fonts: Counter
    heading: tuple[float, str, str] | None  # (o'lcham, rang, shrift) — eng katta matn


def _srgb(parent) -> str | None:
    if parent is None:
        return None
    fill = parent.find(qn("a:solidFill"))
    if fill is None:
        return None
    color = fill.find(qn("a:srgbClr"))
    return color.get("val").upper() if color is not None and color.get("val") else None


def _area(sp, slide_area: float) -> float:
    ext = sp.find(f"{qn('p:spPr')}/{qn('a:xfrm')}/{qn('a:ext')}")
    if ext is None or not slide_area:
        return 0.0
    return int(ext.get("cx", 0)) * int(ext.get("cy", 0)) / slide_area


def collect(elements, slide_area: float) -> Palette:
    fills: Counter = Counter()
    light: Counter = Counter()
    dark: Counter = Counter()
    fonts: Counter = Counter()
    heading: tuple[float, str, str] | None = None
    for element in elements:
        for sp in element.iter(qn("p:sp")):
            area = _area(sp, slide_area)
            fill = _srgb(sp.find(qn("p:spPr")))
            if fill and area < 0.8:
                fills[fill] += area
            for run in sp.iter(qn("a:r")):
                props = run.find(qn("a:rPr"))
                text = "".join(t.text or "" for t in run.iter(qn("a:t"))).strip()
                if props is None or not text:
                    continue
                color = _srgb(props)
                latin = props.find(qn("a:latin"))
                face = latin.get("typeface", "") if latin is not None else ""
                if face and not face.startswith("+"):
                    fonts[face] += len(text)
                if color:
                    if luminance(color) > 0.5:
                        light[color] += len(text)
                    elif luminance(color) < 0.2:
                        dark[color] += len(text)
                size = int(props.get("sz", 0)) / 100
                if size and (heading is None or size > heading[0]):
                    heading = (size, color or "", face)
    return Palette(fills, light, dark, fonts, heading)


@dataclass(frozen=True)
class Theme:
    colors: dict[str, str]
    major: str
    minor: str

    @property
    def is_default(self) -> bool:
        return self.colors.get("accent1", "") in DEFAULT_ACCENTS


def read_theme(master) -> Theme:
    colors: dict[str, str] = {}
    major = minor = ""
    try:
        root = parse_part_xml(master.part.part_related_by(RT.THEME).blob)
    except (KeyError, ValueError):
        return Theme(colors, major, minor)
    scheme = root.find(f".//{qn('a:clrScheme')}")
    if scheme is not None:
        for slot in scheme:
            name = slot.tag.split("}")[-1]
            for color in slot:
                value = color.get("val") if color.tag == qn("a:srgbClr") else color.get("lastClr")
                if value:
                    colors[name] = value.upper()
    for tag in ("a:majorFont", "a:minorFont"):
        node = root.find(f".//{qn(tag)}/{qn('a:latin')}")
        face = node.get("typeface", "") if node is not None else ""
        if tag == "a:majorFont":
            major = face
        else:
            minor = face
    return Theme(colors, major, minor)


def mean_color(image) -> str:
    from PIL import ImageStat

    return "".join(f"{round(channel):02X}" for channel in ImageStat.Stat(image).mean[:3])


def picture_accent(image) -> str:
    """Rasmdagi asosiy rang (eng ko'p uchraydigan, to'yinganroq), o'qiladigan darajada to'q."""
    small = image.quantize(colors=8).convert("RGB")
    best, score = None, 0.0
    for amount, (r, g, b) in small.getcolors(maxcolors=256) or []:
        color = f"{r:02X}{g:02X}{b:02X}"
        _h, light, saturation = hls(color)
        weight = amount * (0.2 + saturation) * (1 if 0.1 < light < 0.9 else 0.2)
        if weight > score:
            best, score = color, weight
    return with_lightness(best or mean_color(image), 0.28, 0.42)


def _accent(palette: Palette, theme: Theme, picture: str | None = None) -> tuple[str, str]:
    if not theme.is_default and theme.colors.get("accent1"):
        first = theme.colors["accent1"]
        return first, theme.colors.get("accent2", with_lightness(first, 0.45, 0.6))
    candidates: Counter = Counter()
    for counter, weight in ((palette.fills, 300), (palette.light_text, 1), (palette.dark_text, 1)):
        for color, amount in counter.items():
            _h, light, saturation = hls(color)
            if saturation > 0.15 and 0.08 < light < 0.95:
                candidates[color] += amount * weight * saturation
    if not candidates:
        first = picture or FALLBACK_ACCENT
    else:
        first = with_lightness(candidates.most_common(1)[0][0], 0.3, 0.5)
    _h, light, _s = hls(first)
    second = with_lightness(first, light + 0.14, light + 0.14)
    return first, second


def build_style(
    palette: Palette,
    theme: Theme,
    tone: str,
    picture: str | None = None,
    accent: str | None = None,
    overrides: dict | None = None,
) -> Style:
    """`picture` — fon rasmidan olingan rang (boshqa manba bo'lmasa), `accent` — admin
    tanlagani (hammasidan ustun). `overrides` — admin sozlamasi (`apply_overrides`)."""
    style = _auto_style(palette, theme, tone, picture, accent)
    return apply_overrides(style, overrides) if overrides else style


def apply_overrides(style: Style, overrides: dict) -> Style:
    """Admin tanlagan shrift va ranglar (`None` — avtomatik qoladi):
    `{heading_font, body_font, colors: {heading, text, card, card_text, border}, border_width}`.
    Karta foni berilsa, u shaffof emas; karta matni berilmasa — fonda o'qiladigan rang."""
    colors = overrides.get("colors") or {}
    changes: dict = {}
    if overrides.get("heading_font"):
        changes["heading_font"] = overrides["heading_font"]
    if overrides.get("body_font"):
        changes["body_font"] = overrides["body_font"]
    if colors.get("text"):
        changes["text"] = colors["text"]
        changes["muted"] = mix(colors["text"], "9CA3AF", 0.3)
    if colors.get("heading"):
        changes["heading"] = colors["heading"]
    card = colors.get("card")
    if card:
        changes |= {"card": card, "card_alpha": None}
    card_text = colors.get("card_text") or (readable_on(card) if card else None)
    if card_text:
        changes["card_text"] = card_text
    if card or card_text:
        changes["card_muted"] = mix(
            changes.get("card_text", style.card_text), changes.get("card", style.card), 0.3
        )
    width = float(overrides.get("border_width") or 0)
    if width > 0:
        changes |= {"border": colors.get("border") or style.accent, "border_pt": width}
    return replace(style, **changes)


def _auto_style(
    palette: Palette, theme: Theme, tone: str, picture: str | None, accent: str | None
) -> Style:
    if accent:
        _h, light, _s = hls(accent)
        accent2 = with_lightness(accent, light + 0.14, light + 0.14)
    else:
        accent, accent2 = _accent(palette, theme, picture)
    detected_fonts = [family(face) for face, _count in palette.fonts.most_common()]
    heading_font = family(palette.heading[2]) if palette.heading and palette.heading[2] else ""
    if not theme.is_default or theme.major.lower() not in DEFAULT_FONTS or not detected_fonts:
        heading_font = family(theme.major) or "Calibri"
        body_font = family(theme.minor) or heading_font
    else:
        heading_font = heading_font or detected_fonts[0]
        body_font = next((face for face in detected_fonts if face != heading_font), heading_font)

    theme_light = theme.colors.get("lt1", "")
    if not theme_light or theme.is_default or luminance(theme_light) < 0.6:
        theme_light = LIGHT_TEXT
    theme_dark = theme.colors.get("dk1", "")
    if not theme_dark or theme.is_default or luminance(theme_dark) > 0.2:
        theme_dark = DARK_TEXT
    if tone == "light":
        text = palette.light_text.most_common(1)[0][0] if palette.light_text else theme_light
        muted = mix(text, "9CA3AF", 0.25)
    else:
        text = palette.dark_text.most_common(1)[0][0] if palette.dark_text else theme_dark
        muted = mix(text, "FFFFFF", 0.32)

    light_fills = [c for c, _a in palette.fills.most_common() if luminance(c) > 0.6]
    card_alpha: int | None = None
    if light_fills and (tone == "light" or luminance(light_fills[0]) < 0.93):
        card = light_fills[0]
    elif tone == "light":
        card, card_alpha = theme_light, 94
    else:
        card = mix(accent, "FFFFFF", 0.88)
    if luminance(card) > 0.42:
        card_text = palette.dark_text.most_common(1)[0][0] if palette.dark_text else theme_dark
    else:
        card_text = LIGHT_TEXT
    return Style(
        heading_font=heading_font,
        body_font=body_font,
        text=text,
        muted=muted,
        accent=accent,
        accent2=accent2,
        on_accent=readable_on(accent),
        card=card,
        card_alpha=card_alpha,
        card_text=card_text,
        card_muted=mix(card_text, card, 0.3),
        tone=tone,
    )


def detect_tone(palette: Palette, background: str | None = None) -> str:
    """Matn ohangi: eng katta matn rangi (Canva) yoki fon rangi bo'yicha; noma'lum — `dark`."""
    if palette.heading and palette.heading[1]:
        return "light" if luminance(palette.heading[1]) > 0.5 else "dark"
    if background:
        return "dark" if luminance(background) > 0.4 else "light"
    return "dark"
