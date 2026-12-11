# ruff: noqa: F811 — test_pptx fixture'lari import qilingan
"""Maketli chizish: saqlangan maketi bor tur faqat matn qutilari bilan, maketdagi joyda chiqadi."""

import io

import pytest
from pptx import Presentation as PptxFile
from pptx.util import Emu

from apps.presentations.deck.layout_render import DEFS, has_layout
from apps.presentations.deck.registry import REGISTRY
from apps.presentations.deck.render import render_design
from apps.presentations.deck.validate import validate_design
from apps.presentations.pptx_rules import inspect_template
from apps.presentations.pptx_sample import build_design_template

from .test_design_deck import sample_deck


@pytest.fixture(scope="module")
def template() -> bytes:
    return build_design_template()


def _slides():
    slides, errors = validate_design(sample_deck())
    assert errors == {}
    return slides


def test_every_layout_type_is_registered_and_has_a_sample():
    for slide_type in DEFS:
        assert slide_type in REGISTRY


def test_saved_layout_draws_only_text_at_layout_position(template):
    design = inspect_template(template).design
    slides = _slides()
    layouts = {"title": {"title": {"x": 10, "y": 20, "w": 50, "h": 30, "visible": True,
                                   "style": {"fontSize": 4, "color": "#112233",
                                             "textAlign": "right"}}}}  # fmt: skip
    prs = PptxFile(io.BytesIO(render_design(template, slides, design, layouts=layouts).data))
    first = prs.slides[0]
    boxes = [s for s in first.shapes if s.name.startswith("el-")]
    assert [s.name for s in boxes] == ["el-title", "el-subtitle"][: len(boxes)]
    title = boxes[0]
    assert title.left == int(prs.slide_width * 0.10)
    assert title.top == int(prs.slide_height * 0.20)
    run = title.text_frame.paragraphs[0].runs[0]
    assert str(run.font.color.rgb) == "112233"
    assert Emu(int(run.font.size)).pt <= Emu(prs.slide_width).pt * 0.04 + 0.01
    # Faqat matn: karta, chiziq va boshqa shakl yo'q.
    assert all(s.has_text_frame for s in first.shapes)


def test_default_layout_used_without_saved_layout(template):
    design = inspect_template(template).design
    slides = _slides()
    prs = PptxFile(io.BytesIO(render_design(template, slides, design, layouts={}).data))
    for slide, data in zip(prs.slides, slides, strict=False):
        if has_layout(data["type"], {}):
            assert all(shape.name.startswith(("el-", "timeline-")) for shape in slide.shapes)


@pytest.mark.parametrize("slide_type", sorted(DEFS))
def test_each_type_renders_with_layout(template, slide_type):
    design = inspect_template(template).design
    sample = {**REGISTRY[slide_type].sample}
    layouts = {slide_type: {DEFS[slide_type][0].key: {"x": 5, "y": 5, "w": 90, "h": 90,
                                                      "visible": True}}}  # fmt: skip
    prs = PptxFile(io.BytesIO(render_design(template, [sample], design, layouts=layouts).data))
    shapes = list(prs.slides[0].shapes)
    assert shapes and all(s.name.startswith(("el-", "timeline-")) for s in shapes)


def test_comparison_2_reads_left_and_right_sides():
    from apps.presentations.deck.layout_render import DEFS, parts

    slide = {"type": "comparison_2", "title": "T",
             "left": {"title": "A", "items": ["a1", "a2"]},
             "right": {"title": "B", "items": ["b1"]}}  # fmt: skip
    cols = [d for d in DEFS["comparison_2"] if d.key.startswith("col_")]
    assert parts(cols[0], slide) == ("A", ["• a1", "• a2"])
    assert parts(cols[1], slide) == ("B", ["• b1"])


def test_side_titles_fall_back_like_kind_renderer_and_frontend():
    """Sarlavhasiz `pros_cons`/`before_after` — kartali chizish va frontend `toSupported` dagi
    standart nom («Afzalliklari», «Avval»…); maketli PPTX'da bo'sh qolmasin."""
    from apps.presentations.deck.layout_render import DEFS, parts

    pc = {"type": "pros_cons", "title": "T", "pros": ["p"], "cons": ["c"]}
    by_key = {d.key: d for d in DEFS["pros_cons"]}
    assert parts(by_key["pros"], pc) == ("Afzalliklari", ["• p"])
    assert parts(by_key["cons"], {**pc, "cons_title": "Zarar"}) == ("Zarar", ["• c"])
    ba = {"type": "before_after", "title": "T", "before": {"items": ["x"]},
          "after": {"items": ["y"]}}  # fmt: skip
    by_key = {d.key: d for d in DEFS["before_after"]}
    assert parts(by_key["before"], ba)[0] == "Avval"
    assert parts(by_key["after"], ba)[0] == "Keyin"


def test_fill_blanks_long_underscores_become_one_blank():
    from apps.presentations.deck.layout_render import DEFS, parts

    slide = {"type": "fill_blanks", "sentences": [{"text": "Yer _____ aylanadi", "answer": "x"}]}
    items = next(d for d in DEFS["fill_blanks"] if d.key == "items")
    assert parts(items, slide) == ("", ["1. Yer ________ aylanadi"])


def test_every_sample_fills_its_first_layout_elements():
    from apps.presentations.deck.layout_render import parts

    for slide_type, defs in DEFS.items():
        sample = REGISTRY[slide_type].sample
        head, lines = parts(defs[0], sample)
        assert head.strip() or lines, f"{slide_type}: birinchi element bo'sh"
        filled = [d for d in defs if any(parts(d, sample))]
        assert len(filled) >= 2 or slide_type == "ending", slide_type


def test_timeline_layout_draws_connector_line_and_dots():
    from apps.presentations.deck.layout_render import connectors

    boxes = [(6, 24, 28, 31), (36, 24, 28, 31), (66, 24, 28, 31), (6, 57, 28, 31)]
    lines, dots = connectors("timeline", boxes)
    assert len(lines) == 2 and len(dots) == 4
    lines, dots = connectors("vertical_timeline", [(6, 24, 88, 10), (6, 36, 88, 10)])
    assert len(lines) == 1 and len(dots) == 2
    assert connectors("timeline", []) == ([], [])


def _other_type_slides():
    return [REGISTRY[t].sample for t in ("formula", "bar_chart")]


def test_layout_mode_draws_no_card_behind_text_of_other_types(template):
    design = inspect_template(template).design
    slides = _other_type_slides()
    prs = PptxFile(io.BytesIO(render_design(template, slides, design, layouts={}).data))
    assert all(s.name not in ("card", "card-edge") for slide in prs.slides for s in slide.shapes)


def test_card_mode_still_draws_cards_without_layouts(template):
    design = inspect_template(template).design
    slides = _other_type_slides()
    prs = PptxFile(io.BytesIO(render_design(template, slides, design).data))
    assert any(s.name == "card" for slide in prs.slides for s in slide.shapes)


def test_layout_colors_take_most_used_saved_colors():
    from apps.presentations.deck.render import layout_colors

    layouts = {
        "plan": {
            "title": {"style": {"color": "#0E6B5C"}},
            "items": {"style": {"color": "#3E3A36"}},
        },
        "points": {"title": {"style": {"color": "#0E6B5C"}}, "items": {"style": {}}},
        "title": {"title": {"style": {"color": "#FF0000"}}},
    }
    assert layout_colors(layouts, "content") == {"heading": "0E6B5C", "text": "3E3A36"}
    assert layout_colors(layouts, "title") == {"heading": "FF0000"}
    assert layout_colors(None, "content") == {}
