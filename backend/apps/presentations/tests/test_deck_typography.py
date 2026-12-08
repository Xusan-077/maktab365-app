"""Dizayn qoidalari: yagona tipografika shkalasi (22pt dan kichik emas), standart shriftlar,
kartalardagi accent chiziq, katta raqamlar, jadval, ikki ustunli reja va ajratilgan birinchi gap."""

import io

import pytest
from pptx import Presentation as PptxFile
from pptx.enum.shapes import MSO_SHAPE_TYPE

from apps.presentations.deck import typography as typo
from apps.presentations.deck.registry import REGISTRY
from apps.presentations.deck.render import render_design
from apps.presentations.deck.validate import validate_design
from apps.presentations.pptx_rules import inspect_template
from apps.presentations.pptx_sample import build_design_template

from .test_deck_types import deck_of


@pytest.fixture(scope="module")
def template() -> tuple[bytes, dict]:
    data = build_design_template()
    return data, inspect_template(data).design


def _render(template, *middle: dict, design: dict | None = None):
    data, base = template
    slides, errors = validate_design(deck_of(*middle))
    assert errors == {}
    result = render_design(data, slides, {**base, **(design or {})}, "Sinov")
    assert result.overflows == []
    pptx = PptxFile(io.BytesIO(result.data))
    scale = pptx.slide_height / 914400 / typo.REFERENCE_HEIGHT_IN
    return slides, pptx, scale


def _runs(shapes):
    for shape in shapes:
        if shape.shape_type == MSO_SHAPE_TYPE.GROUP:
            yield from _runs(shape.shapes)
        elif shape.has_text_frame:
            for paragraph in shape.text_frame.paragraphs:
                yield from (run for run in paragraph.runs if run.text.strip())
        elif shape.has_table:
            for row in shape.table.rows:
                for cell in row.cells:
                    for paragraph in cell.text_frame.paragraphs:
                        yield from (run for run in paragraph.runs if run.text.strip())


def _slide_of(slides, pptx, kind: str):
    return pptx.slides[next(i for i, s in enumerate(slides) if s["type"] == kind)]


def test_samples_never_go_below_22pt(template):
    """Namuna (oddiy uzunlikdagi) matnlar hech qayerda 22pt (20 × 11.25" da) dan kichik emas."""
    middle = [item.sample for name, item in REGISTRY.items() if name not in ("title", "summary")]
    for start in range(0, len(middle), 14):
        slides, pptx, scale = _render(template, *middle[start : start + 14])
        floor = typo.FLOOR * scale - 0.05
        for index, slide in enumerate(pptx.slides):
            small = [(r.text[:30], r.font.size.pt) for r in _runs(slide.shapes)
                     if r.font.size is not None and r.font.size.pt < floor]  # fmt: skip
            assert small == [], (slides[index]["type"], small)


def test_heading_scale_and_default_fonts(template):
    slides, pptx, scale = _render(template, REGISTRY["cards_3"].sample)
    slide = _slide_of(slides, pptx, "cards_3")
    title = next(r for r in _runs(slide.shapes) if r.text == slides[1]["title"])
    assert title.font.size.pt == pytest.approx(typo.SLIDE_TITLE * scale, abs=0.2)
    assert title.font.name == "Playfair Display"
    body = next(r for r in _runs(slide.shapes) if r.text == slides[1]["items"][0]["text"])
    assert body.font.name == "Inter"
    assert body.font.size.pt >= typo.FLOOR * scale - 0.05


def test_admin_font_wins_over_default(template):
    slides, pptx, _ = _render(template, REGISTRY["cards_3"].sample,
                              design={"heading_font": "Lato", "body_font": "Roboto"})  # fmt: skip
    slide = _slide_of(slides, pptx, "cards_3")
    fonts = {r.font.name for r in _runs(slide.shapes)}
    assert "Lato" in fonts and "Roboto" in fonts
    assert not fonts & {"Playfair Display", "Inter"}


def test_cards_have_accent_edge(template):
    slides, pptx, _ = _render(template, REGISTRY["cards_3"].sample)
    slide = _slide_of(slides, pptx, "cards_3")
    cards = [s for s in slide.shapes if s.name == "card"]
    edges = [s for s in slide.shapes if s.name == "card-edge"]
    assert len(edges) == len(cards) == 3
    for edge in edges:  # tor va baland karta — chiziq tepada
        assert edge.width > edge.height


def test_statistics_numbers_are_large_and_accented(template):
    slides, pptx, scale = _render(template, REGISTRY["statistics"].sample)
    slide = _slide_of(slides, pptx, "statistics")
    values = {stat["value"] for stat in slides[1]["stats"]}
    numbers = [r for r in _runs(slide.shapes) if r.text in values]
    labels = [r for r in _runs(slide.shapes) if r.text not in values | {slides[1]["title"]}]
    assert numbers and labels
    assert min(r.font.size.pt for r in numbers) > 1.5 * max(r.font.size.pt for r in labels)
    accent = {str(r.font.color.rgb) for r in numbers}
    assert len(accent) == 1 and accent != {str(r.font.color.rgb) for r in labels}


def test_table_is_large_bold_first_column_and_fills_space(template):
    slides, pptx, scale = _render(template, REGISTRY["table"].sample)
    slide = _slide_of(slides, pptx, "table")
    table = next(s for s in slide.shapes if s.has_table)
    grid = table.table
    for r, row in enumerate(grid.rows):
        for c, cell in enumerate(row.cells):
            run = cell.text_frame.paragraphs[0].runs[0]
            assert run.font.size.pt >= typo.TABLE_MIN * scale - 0.05
            assert run.font.bold == (r == 0 or c == 0)
    heights = {row.height for row in list(grid.rows)[1:]}
    assert max(heights) - min(heights) < 914400 * 0.05  # qatorlar teng cho'zilgan
    assert table.height > pptx.slide_height * 0.4


def test_plan_two_columns_equal_rows_and_font(template):
    items = [f"{n}-band: kashfiyotlar va ularning natijalari" for n in range(1, 8)]
    plan = {"type": "plan", "title": "Dars rejasi", "items": items}
    slides, pptx, _ = _render(template, plan)
    slide = _slide_of(slides, pptx, "plan")
    rows = [s for s in slide.shapes if s.name == "card"]
    assert len(rows) == 7
    assert len({s.height for s in rows}) == 1
    assert len({s.left for s in rows}) == 2
    sizes = {r.font.size.pt for r in _runs(slide.shapes) if r.text in plan["items"]}
    assert len(sizes) == 1


def test_long_paragraph_highlights_first_sentence(template):
    sample = REGISTRY["subtitle_description"].sample
    slides, pptx, scale = _render(template, sample)
    slide = _slide_of(slides, pptx, "subtitle_description")
    first = sample["description"].split(". ")[0]
    runs = [r for r in _runs(slide.shapes) if r.text.strip() in (first + ".", first)]
    assert runs and runs[0].font.bold
    rest = next(r for r in _runs(slide.shapes) if r.text.startswith("Kompas"))
    assert not rest.font.bold
    assert rest.font.size.pt <= typo.LEAD * scale + 0.05
