"""`design` shablon sozlamasi (`PptxTemplate.design`): yuklashda taxminlanadi, admin o'zgartiradi.

```
{
  "mode": "layouts" | "slides",          # fon manbasi (maketlar yoki Canva slaydlari)
  "title_slide": 1, "content_slide": 2,  # faqat `slides` rejimida (1 dan)
  "slide_count": 11,                     # shablondagi slaydlar (ma'lumot uchun)
  "safe_area": {"title": {"left": 10, "top": 10, "right": 10, "bottom": 47}, "content": {...}},
  "text_tone": {"title": "light", "content": "dark"},
  "accent": "1554D1",                    # null — shablondan taxmin
  "heading_font": "Montserrat",          # null — shablondan (`pptx_rules.FONT_CHOICES` dan)
  "body_font": null,
  "colors": {"title": {...}, "content": {"heading": "112233", "text": null, "card": null,
             "card_text": null, "border": "1554D1"}},   # null — shablondan
  "border_width": 1.5                    # karta chegarasi (pt), 0 — chegarasiz
}
```
"""

from typing import Annotated, Literal

from pptx.oxml.ns import qn
from pydantic import BaseModel, ConfigDict, Field, model_validator

from ..pptx_rules import FONT_CHOICES
from .background import (
    KINDS,
    Source,
    background_image,
    free_area,
    safe_area,
    sources,
)
from .style import (
    build_style,
    collect,
    detect_tone,
    luminance,
    mean_color,
    picture_accent,
    read_theme,
)

Tone = Literal["light", "dark"]
Hex = Annotated[str, Field(pattern=r"^[0-9A-F]{6}$")]
Font = Literal[FONT_CHOICES]  # type: ignore[valid-type]
MIN_SIDE = 20.0  # xavfsiz hudud eni/bo'yi kamida 20%


class Edges(BaseModel):
    model_config = ConfigDict(extra="forbid")

    left: float = Field(ge=0, le=80)
    top: float = Field(ge=0, le=80)
    right: float = Field(ge=0, le=80)
    bottom: float = Field(ge=0, le=80)

    @model_validator(mode="after")
    def _room(self):
        if 100 - self.left - self.right < MIN_SIDE or 100 - self.top - self.bottom < MIN_SIDE:
            raise ValueError("safe_area_too_small")
        return self


class PerKind(BaseModel):
    model_config = ConfigDict(extra="forbid")


class SafeAreas(PerKind):
    title: Edges
    content: Edges


class Tones(PerKind):
    title: Tone
    content: Tone


class KindColors(BaseModel):
    """Admin tanlagan ranglar (`RRGGBB`); `None` — shablondan avtomatik."""

    model_config = ConfigDict(extra="forbid")

    heading: Hex | None = None  # slayd sarlavhasi
    text: Hex | None = None  # fondagi matn
    card: Hex | None = None  # karta foni
    card_text: Hex | None = None  # karta ichidagi matn
    border: Hex | None = None  # karta chegarasi (berilmasa — accent)


class Colors(PerKind):
    title: KindColors = Field(default_factory=KindColors)
    content: KindColors = Field(default_factory=KindColors)


class DesignSettings(BaseModel):
    model_config = ConfigDict(extra="forbid")

    mode: Literal["layouts", "slides"]
    title_slide: int | None = Field(default=None, ge=1)
    content_slide: int | None = Field(default=None, ge=1)
    slide_count: int = Field(default=0, ge=0)
    safe_area: SafeAreas
    text_tone: Tones
    # Ajratilgan rang (`RRGGBB`): yuklashda mavzu, shakllar yoki fon rasmidan taxmin qilinadi.
    accent: str | None = Field(default=None, pattern=r"^[0-9A-F]{6}$")
    heading_font: Font | None = None
    body_font: Font | None = None
    colors: Colors = Field(default_factory=Colors)
    border_width: float = Field(default=0, ge=0, le=6)  # pt; 0 — chegarasiz


# --- Yuklashda taxmin qilish ---


def _solid_background(source: Source, theme) -> str | None:
    for element in (source.element, source.master._element):
        fill = element.find(f"{qn('p:cSld')}/{qn('p:bg')}/{qn('p:bgPr')}/{qn('a:solidFill')}")
        if fill is None:
            continue
        rgb = fill.find(qn("a:srgbClr"))
        if rgb is not None:
            return rgb.get("val")
        scheme = fill.find(qn("a:schemeClr"))
        if scheme is not None:
            name = {"bg1": "lt1", "bg2": "lt2", "tx1": "dk1", "tx2": "dk2"}.get(scheme.get("val"))
            return theme.colors.get(name or scheme.get("val"))
    return "FFFFFF"  # fon berilmagan — oq


def guess_tone(source: Source, slide_area: float) -> str:
    image = background_image(source)
    if image is not None:
        return "light" if luminance(mean_color(image)) < 0.4 else "dark"
    palette = collect([source.element], slide_area)
    background = _solid_background(source, read_theme(source.master))
    if palette.heading and palette.heading[1]:
        return detect_tone(palette)
    return detect_tone(palette, background)


def _content_slide(prs) -> int:
    """Oddiy slayd foni: 2-slayddan boshlab rasm va kollajsiz, matn uchun bo'sh joyi eng keng
    slayd (o'rtadagi mayda bezaklar fonda qolmaydi — `background.ornaments`); teng bo'lsa —
    oldingisi."""
    slides = list(prs.slides)
    if len(slides) < 2:
        return 1
    width, height = prs.slide_width, prs.slide_height
    best = max(
        range(1, len(slides)),
        key=lambda n: (free_area(slides[n]._element, width, height), -n),
    )
    return best + 1


def guess_accent(source: Source, slide_area: float) -> str:
    """Mavzu rangi (standart Office bo'lmasa), shakllar rangi yoki fon rasmidagi asosiy rang."""
    image = background_image(source)
    picture = picture_accent(image) if image is not None else None
    palette = collect([source.element], slide_area)
    return build_style(palette, read_theme(source.master), "dark", picture).accent


def guess(prs, mode: str) -> dict:
    """Shablon yuklanganda: fon manbalari, xavfsiz hudud, matn ohangi va ajratilgan rang."""
    slides = list(prs.slides)
    design: dict = {"mode": mode, "slide_count": len(slides)}
    if mode == "slides":
        design["title_slide"] = 1
        design["content_slide"] = _content_slide(prs)
    found = sources(prs, design)
    width, height = prs.slide_width, prs.slide_height
    design["safe_area"] = {}
    design["text_tone"] = {}
    for kind in KINDS:
        source = found[kind]
        design["safe_area"][kind] = safe_area(source.element, width, height)
        design["text_tone"][kind] = guess_tone(source, width * height)
    design["accent"] = guess_accent(found["content"], width * height).upper()
    return DesignSettings.model_validate(design).model_dump()
