"""Yangi tizim: tekshirilgan slaydlar + shablon (`design` sozlamasi) → `.pptx` baytlari."""

import io
from collections import Counter
from collections.abc import Callable
from dataclasses import dataclass, field, replace

import structlog
from pptx import Presentation as PptxFile

from ..pptx_render import RenderError
from . import layout_render
from .background import KINDS, Backgrounds, default_safe_area
from .canvas import Canvas, Overflow
from .geometry import Box
from .kinds.ending import THANKS
from .registry import REGISTRY
from .style import Style, build_style, collect, read_theme

AUTHOR = "darslik365.uz"
logger = structlog.get_logger(__name__)


def area_box(safe: dict | None) -> Box:
    """Foizdagi chetlar (`left/top/right/bottom`) → quti."""
    safe = {**default_safe_area(), **(safe or {})}
    left, top = safe["left"] / 100, safe["top"] / 100
    right, bottom = safe["right"] / 100, safe["bottom"] / 100
    return Box(left, top, max(1 - left - right, 0.1), max(1 - top - bottom, 0.1))


def layout_colors(layouts: dict | None, kind: str) -> dict[str, str]:
    """Shablon maketida saqlangan eng ko'p ishlatilgan sarlavha va matn rangi (shu fon turi uchun):
    maketga kirmagan turlar ham shablondagi ranglarda chizilsin."""
    from .layouts import background_kind

    heading: Counter = Counter()
    text: Counter = Counter()
    for slide_type, elements in (layouts or {}).items():
        if background_kind(slide_type) != kind:
            continue
        for key, element in elements.items():
            color = ((element or {}).get("style") or {}).get("color")
            if color:
                (heading if key == "title" else text)[color.lstrip("#").upper()] += 1
    out = {}
    if heading:
        out["heading"] = heading.most_common(1)[0][0]
    if text:
        out["text"] = text.most_common(1)[0][0]
    return out


def resolve_styles(
    prs, backgrounds: Backgrounds, design: dict, layouts: dict | None = None
) -> dict[str, Style]:
    """Titul va oddiy slayd uslubi (ranglar, shriftlar): shablondan va admin sozlamasidan.
    PPTX renderer va HTML tema (`html_theme`) bir xil natija oladi."""
    area = prs.slide_width * prs.slide_height
    styles = {}
    for kind in KINDS:
        source = backgrounds.sources[kind]
        palette = collect([source.element], area)
        tone = (design.get("text_tone") or {}).get(kind) or "dark"
        overrides = {
            "heading_font": design.get("heading_font"),
            "body_font": design.get("body_font"),
            "colors": (design.get("colors") or {}).get(kind) or {},
            "border_width": design.get("border_width") or 0,
        }
        saved = layout_colors(layouts, kind)
        for key, value in saved.items():
            overrides["colors"] = {
                **overrides["colors"],
                **{key: overrides["colors"].get(key) or value},
            }
        styles[kind] = build_style(
            palette,
            read_theme(source.master),
            tone,
            accent=design.get("accent"),
            overrides=overrides,
        )
    return styles


@dataclass
class RenderResult:
    data: bytes
    overflows: list[Overflow] = field(default_factory=list)


def ending_slide(grade: int | None = None, topic: str = "") -> dict:
    """Taqdimot oxiridagi yakuniy slayd (`ending` type'i): «E'tiboringiz uchun rahmat!», izohda
    sinf va dars mavzusi («8-sinf · Mavzu»). Frontend `endingSlide` bilan bir xil
    (`lib/presentations/slide-renderer/slides.ts`)."""
    parts = [f"{grade}-sinf"] if grade else []
    if topic.strip():
        parts.append(topic.strip())
    slide = {"type": "ending", "title": THANKS}
    description = " · ".join(parts)
    if description:
        slide["description"] = description if len(description) <= 120 else description[:119] + "…"
    return slide


def render_design(
    template: bytes,
    slides: list[dict],
    design: dict,
    topic: str = "",
    images: Callable[[str], bytes | None] | None = None,
    *,
    ending: bool = False,
    grade: int | None = None,
    layouts: dict | None = None,
) -> RenderResult:
    """`images` — rasm kaliti (`asset_id`) → baytlar; berilmasa rasmlar chizilmaydi (matn joyni
    egallaydi). `ending` — oxiriga yakuniy slayd (`ending_slide(grade, topic)`; to'liq taqdimot
    uchun, namunalarda emas); JSON o'zi `ending` bilan tugasa, ikkinchisi qo'shilmaydi.
    `layouts` — shablonning `slide_layouts`. Berilsa (bo'sh `{}` ham) maketli tur
    (`layout_render.DEFS`) faqat matndan iborat bo'lib maket joylarida chiziladi — shu tur uchun
    saqlanmagan bo'lsa standart joylarda (frontend `SlideRenderer` ham shunday); `None` — kartali
    chizish."""
    try:
        prs = PptxFile(io.BytesIO(template))
    except Exception as exc:  # noqa: BLE001
        raise RenderError("invalid_template") from exc
    try:
        backgrounds = Backgrounds(prs, design)
    except LookupError as exc:
        raise RenderError(str(exc)) from exc

    width, height = prs.slide_width, prs.slide_height
    styles = resolve_styles(prs, backgrounds, design, layouts)
    areas = {kind: area_box((design.get("safe_area") or {}).get(kind)) for kind in KINDS}

    overflows: list[Overflow] = []
    closing = ending and not (slides and slides[-1].get("type") == "ending")
    for index, data in enumerate([*slides, ending_slide(grade, topic)] if closing else slides):
        kind = REGISTRY.get(data["type"])
        if kind is None:
            # Olib tashlangan type (`matching`, `table`): bazadagi eski taqdimot qayta chizilganda
            # shu slayd tushirib qoldiriladi, qolgani chiziladi.
            logger.warning("deck_type_removed", type=data["type"], slide=index)
            continue
        slide = backgrounds.new_slide(kind.background)
        if layout_render.has_layout(data["type"], layouts):
            layout_render.draw(
                slide, data, data["type"], layouts, styles[kind.background], width, height
            )
            if notes := layout_render.notes_of(data["type"], data):
                slide.notes_slide.notes_text_frame.text = notes
            continue
        flat = layouts is not None
        style = styles[kind.background]
        if flat:  # kartasiz: matn fondagi rangda (karta matni rangi emas)
            style = replace(style, card_text=style.text, card_muted=style.muted)
        canvas = Canvas(
            slide, width, height, style, areas[kind.background], images=images, flat=flat
        )
        notes = kind.render(canvas, data)
        overflows += [replace(item, slide=index) for item in canvas.overflows]
        if notes:
            slide.notes_slide.notes_text_frame.text = notes
    backgrounds.finish()

    prs.core_properties.title = topic[:200]
    prs.core_properties.author = AUTHOR
    out = io.BytesIO()
    prs.save(out)
    return RenderResult(out.getvalue(), overflows)
