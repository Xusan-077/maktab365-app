"""Slayd foni: shablondan faqat dizayn (fon, rasm, bezak) olinadi, matn olib tashlanadi.

Ikki manba:
- `layouts` — Slide Master'da `content` maketi (majburiy) va `title` maketi (ixtiyoriy; yo'q
  bo'lsa `content`). Maketdagi joylar (placeholder) olib tashlanadi — LibreOffice ularni ba'zan
  oddiy shakl qilib chizadi.
- `slides` — maket yo'q (Canva eksporti): `title_slide` (odatda 1) titul foni, `content_slide`
  (odatda 2) oddiy slaydlar foni. Slayd nusxalanadi: rasm va bezaklar qoladi, matnli shakllar,
  jadval/diagrammalar va joylar olib tashlanadi.

Natijada shablonning o'z slaydlari o'chiriladi.
"""

import copy
import io
from dataclasses import dataclass

from PIL import Image
from pptx.oxml.ns import qn

from ..pptx_rules import norm

R_ATTRS = tuple(
    f"{{http://schemas.openxmlformats.org/officeDocument/2006/relationships}}{name}"
    for name in ("embed", "link", "id", "pict")
)
CONTENT, TITLE = "content", "title"
KINDS = (TITLE, CONTENT)


def has_text(element) -> bool:
    return any((node.text or "").strip() for node in element.iter(qn("a:t")))


def is_placeholder(element) -> bool:
    return element.find(f".//{qn('p:nvPr')}/{qn('p:ph')}") is not None


def find_layout(prs, name: str):
    for master in prs.slide_masters:
        for layout in master.slide_layouts:
            if norm(layout.name) == name:
                return layout
    return None


@dataclass(frozen=True)
class Source:
    """Fon manbasi: `layouts` rejimida maket, `slides` rejimida slayd."""

    kind: str
    layout: object | None = None
    slide: object | None = None

    @property
    def element(self):
        return (self.layout or self.slide)._element

    @property
    def part(self):
        return (self.layout or self.slide).part

    @property
    def master(self):
        layout = self.layout if self.layout is not None else self.slide.slide_layout
        return layout.slide_master


def sources(prs, design: dict) -> dict[str, Source]:
    """Shablon sozlamasidan (`design`) titul va oddiy slayd fon manbalari."""
    if design.get("mode") == "slides":
        slides = list(prs.slides)
        if not slides:
            raise LookupError("layout_missing:content")

        def pick(number, default):
            index = (number or default) - 1
            return (
                slides[index] if 0 <= index < len(slides) else slides[min(default, len(slides)) - 1]
            )

        content = pick(design.get("content_slide"), 2 if len(slides) > 1 else 1)
        title = pick(design.get("title_slide"), 1)
        return {TITLE: Source(TITLE, slide=title), CONTENT: Source(CONTENT, slide=content)}
    content = find_layout(prs, CONTENT)
    if content is None:
        raise LookupError("layout_missing:content")
    title = find_layout(prs, TITLE) or content
    return {TITLE: Source(TITLE, layout=title), CONTENT: Source(CONTENT, layout=content)}


def _strip_layout(layout) -> None:
    tree = layout._element.cSld.spTree
    for child in list(tree):
        if child.tag == qn("p:sp") and is_placeholder(child):
            tree.remove(child)


def _copy_rels(element, source_part, target_part) -> None:
    for node in element.iter():
        for attr in R_ATTRS:
            rid = node.get(attr)
            if not rid or rid not in source_part.rels:
                continue
            rel = source_part.rels[rid]
            if rel.is_external:
                new = target_part.relate_to(rel.target_ref, rel.reltype, is_external=True)
            else:
                new = target_part.relate_to(rel.target_part, rel.reltype)
            node.set(attr, new)


def design_shapes(slide_element, width: int = 0, height: int = 0):
    """Slaydning matnsiz nusxasi uchun shakllar (rasm, bezak, guruhdagi matnsiz qismlar).
    O'lcham berilsa, o'rtadagi mayda bezaklar ham tushiriladi (`ornaments`)."""
    tree = slide_element.find(f"{qn('p:cSld')}/{qn('p:spTree')}")
    skip = ornaments(slide_element, width, height) if width and height else set()
    for child in tree:
        if child.tag in (qn("p:nvGrpSpPr"), qn("p:grpSpPr"), qn("p:graphicFrame")):
            continue
        if child in skip:
            continue
        if child.tag == qn("p:sp") and (has_text(child) or is_placeholder(child)):
            continue
        clone = copy.deepcopy(child)
        if clone.tag == qn("p:grpSp"):
            for sub in list(clone.iter(qn("p:sp"), qn("p:graphicFrame"))):
                if sub.tag == qn("p:graphicFrame") or has_text(sub):
                    sub.getparent().remove(sub)
            if not any(
                node.tag in (qn("p:sp"), qn("p:pic"), qn("p:grpSp"), qn("p:cxnSp"))
                for node in clone.iter()
                if node is not clone
            ):
                continue
        yield clone


class Backgrounds:
    def __init__(self, prs, design: dict):
        self.prs = prs
        self.sources = sources(prs, design)
        self.template_slides = list(prs.slides)
        self.slides_mode = design.get("mode") == "slides"
        if design.get("mode") != "slides":
            for source in {id(s.layout): s for s in self.sources.values()}.values():
                _strip_layout(source.layout)

    def extras(self, limit: int) -> list[tuple[str, int, Source]]:
        """`slides` rejimida titul va oddiy slayddan boshqa shablon slaydlari: `(id, raqam, manba)`,
        `id` = `slide_<raqam>` (raqam 1 dan). Maketli shablonda — yo'q."""
        if not self.slides_mode:
            return []
        used = {self.sources[kind].slide.slide_id for kind in KINDS}
        found = []
        for number, slide in enumerate(self.template_slides, 1):
            if slide.slide_id in used:
                continue
            found.append((f"slide_{number}", number, Source(f"slide_{number}", slide=slide)))
            if len(found) >= limit:
                break
        return found

    def new_slide(self, kind: str):
        return self.add_slide(self.sources[kind])

    def add_slide(self, source: Source):
        layout = source.layout if source.layout is not None else source.slide.slide_layout
        slide = self.prs.slides.add_slide(layout)
        for placeholder in list(slide.placeholders):
            placeholder._element.getparent().remove(placeholder._element)
        if source.slide is not None:
            background = source.slide._element.cSld.find(qn("p:bg"))
            if background is not None:
                clone = copy.deepcopy(background)
                _copy_rels(clone, source.slide.part, slide.part)
                slide._element.cSld.insert(0, clone)
            tree = slide.shapes._spTree
            for shape in design_shapes(
                source.slide._element, self.prs.slide_width, self.prs.slide_height
            ):
                _copy_rels(shape, source.slide.part, slide.part)
                tree.append(shape)
        return slide

    def finish(self) -> None:
        """Shablonning o'z slaydlarini olib tashlaydi (yangi slaydlar tartibi saqlanadi)."""
        ids = self.prs.slides._sldIdLst
        drop = {id(slide.part) for slide in self.template_slides}
        for slide_id in list(ids):
            if id(self.prs.part.related_part(slide_id.rId)) in drop:
                self.prs.part.drop_rel(slide_id.rId)
                ids.remove(slide_id)


# --- Xavfsiz hudud (yuklashda taxminiy qiymat; admin o'zgartiradi) ---

MARGIN_X, MARGIN_Y = 0.07, 0.09
OBSTACLE_AREA = 0.1  # slayd yuzining 10% idan katta matnsiz shakl — rasm/kollaj, ustiga yozilmaydi
# O'rtadagi kichikroq bezaklar ham (kartalar, ramkalar) — ustiga yozilsa chalkashadi. Chet va
# burchakdagilari (markazi chetdan 12% ichida) bezak sifatida qoladi.
INNER_OBSTACLE_AREA = 0.015
EDGE_BAND = 0.12


def _blocks(area: float, x1: float, y1: float, x2: float, y2: float) -> bool:
    if area >= OBSTACLE_AREA:
        return True
    cx, cy = (x1 + x2) / 2, (y1 + y2) / 2
    inner = EDGE_BAND < cx < 1 - EDGE_BAND and EDGE_BAND < cy < 1 - EDGE_BAND
    return area >= INNER_OBSTACLE_AREA and inner


def _boxes(slide_element, width: int, height: int):
    tree = slide_element.find(f"{qn('p:cSld')}/{qn('p:spTree')}")
    for child in tree:
        xfrm = child.find(f"./*/{qn('a:xfrm')}")
        if xfrm is None:
            xfrm = child.find(f"./{qn('p:xfrm')}")
        if xfrm is None:
            continue
        off, ext = xfrm.find(qn("a:off")), xfrm.find(qn("a:ext"))
        if off is None or ext is None:
            continue
        x, y = int(off.get("x", 0)) / width, int(off.get("y", 0)) / height
        w, h = int(ext.get("cx", 0)) / width, int(ext.get("cy", 0)) / height
        yield child, (max(x, 0.0), max(y, 0.0), min(x + w, 1.0), min(y + h, 1.0))


def free_area(slide_element, width: int, height: int) -> float:
    """Katta rasm va kollajlardan bo'sh eng katta to'rtburchak yuzi (slayd ulushi)."""
    x1, y1, x2, y2 = _free_rect(slide_element, width, height)
    return (x2 - x1) * (y2 - y1)


def ornaments(slide_element, width: int, height: int) -> set:
    """O'rtadagi mayda matnsiz bezaklar (chiziq, nuqta, belgi — `INNER_OBSTACLE_AREA` dan kichik):
    ular olib tashlangan matnga tegishli (vaqt chizig'i, ro'yxat belgilari), fonda qoldirilmaydi."""
    found = set()
    for child, (x1, y1, x2, y2) in _boxes(slide_element, width, height):
        if has_text(child) or (x2 - x1) * (y2 - y1) >= INNER_OBSTACLE_AREA:
            continue
        cx, cy = (x1 + x2) / 2, (y1 + y2) / 2
        if EDGE_BAND < cx < 1 - EDGE_BAND and EDGE_BAND < cy < 1 - EDGE_BAND:
            found.add(child)
    return found


def safe_area(slide_element, width: int, height: int) -> dict[str, float]:
    """Matn uchun bo'sh hudud (foizda, chetlardan): katta rasmlar va kollajlardan tashqari eng
    katta to'rtburchak, chetlardan zaxira bilan."""
    x1, y1, x2, y2 = _free_rect(slide_element, width, height)
    result = {
        "left": x1 + MARGIN_X,
        "top": y1 + MARGIN_Y,
        "right": 1 - x2 + MARGIN_X,
        "bottom": 1 - y2 + MARGIN_Y,
    }
    if 1 - result["left"] - result["right"] < 0.35 or 1 - result["top"] - result["bottom"] < 0.35:
        return default_safe_area()
    return {key: round(value * 100, 1) for key, value in result.items()}


def _free_rect(slide_element, width: int, height: int) -> tuple[float, float, float, float]:
    obstacles = []
    for child, (x1, y1, x2, y2) in _boxes(slide_element, width, height):
        area = (x2 - x1) * (y2 - y1)
        if area < 0.8 and not has_text(child) and _blocks(area, x1, y1, x2, y2):
            obstacles.append((x1, y1, x2, y2))
    free = (0.0, 0.0, 1.0, 1.0)
    if obstacles:
        left = min(o[0] for o in obstacles)
        right = max(o[2] for o in obstacles)
        top = min(o[1] for o in obstacles)
        bottom = max(o[3] for o in obstacles)
        options = [
            (0.0, 0.0, left, 1.0),
            (right, 0.0, 1.0, 1.0),
            (0.0, 0.0, 1.0, top),
            (0.0, bottom, 1.0, 1.0),
        ]
        free = max(options, key=lambda r: (r[2] - r[0]) * (r[3] - r[1]))
    return free


def default_safe_area() -> dict[str, float]:
    return {"left": 7.0, "top": 9.0, "right": 7.0, "bottom": 9.0}


def background_image(source: Source) -> Image.Image | None:
    """Fon rasmi (kichraytirilgan, RGB): `p:bg` dagi yoki eng katta rasmli shakl."""
    element, part = source.element, source.part
    blips = []
    background = element.find(f"{qn('p:cSld')}/{qn('p:bg')}")
    if background is not None:
        blips += [(float("inf"), blip) for blip in background.iter(qn("a:blip"))]
    for child in element.find(f"{qn('p:cSld')}/{qn('p:spTree')}"):
        ext = child.find(f"./*/{qn('a:xfrm')}/{qn('a:ext')}")
        blip = next(child.iter(qn("a:blip")), None)
        if ext is not None and blip is not None:
            blips.append((int(ext.get("cx", 0)) * int(ext.get("cy", 0)), blip))
    for _area, blip in sorted(blips, key=lambda item: -item[0]):
        rid = blip.get(qn("r:embed"))
        if not rid or rid not in part.rels:
            continue
        try:
            image = Image.open(io.BytesIO(part.rels[rid].target_part.blob)).convert("RGB")
        except Exception:  # noqa: BLE001, S112 — rasm o'qilmasa keyingisi
            continue
        image.thumbnail((96, 96))
        return image
    return None
