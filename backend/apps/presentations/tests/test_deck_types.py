"""2–3-bosqich va fanlar uchun type'lar: namunalar, chegaralar, maxsus tekshiruvlar (formula,
uzunliklar mosligi, `___`, kod), rasm va sig'ish (eng uzun matn, tor xavfsiz hudud)."""

import copy
import io

import pytest
from PIL import Image
from pptx import Presentation as PptxFile
from pptx.enum.shapes import MSO_SHAPE_TYPE

from apps.presentations.deck.registry import REGISTRY, describe, limits
from apps.presentations.deck.render import render_design
from apps.presentations.deck.stress import extreme_decks, extreme_slide
from apps.presentations.deck.validate import validate_design
from apps.presentations.deck_schemas import DECK_SLIDE_TYPES
from apps.presentations.pptx_rules import inspect_template
from apps.presentations.pptx_sample import DARK, build_design_template

PHASE_2 = {
    "cards_2x2", "cards_3", "quote", "key_takeaway", "comparison_3", "pros_cons", "cause_effect",
    "before_after", "vertical_timeline", "process_steps", "cycle", "pyramid", "statistics",
    "image_text",
}  # fmt: skip
PHASE_3 = {
    "bar_chart", "line_chart", "pie_chart", "image_gallery", "full_image", "person_profile",
    "labeled_diagram", "image_points", "image_compare", "image_steps", "image_quiz",
}  # fmt: skip
SUBJECT = {
    "plan", "formula", "solution_steps", "task", "discussion", "fill_blanks", "true_false",
    "did_you_know", "vocabulary", "code",
}  # fmt: skip
# Tarix shablonidagi kabi tor xavfsiz hudud — chegaralar shunda ham sig'ishi kerak.
NARROW = {"left": 10, "top": 15, "right": 13, "bottom": 12}


@pytest.fixture(scope="module")
def templates() -> dict[str, tuple[bytes, dict]]:
    light, dark = build_design_template(), build_design_template(DARK)
    narrow = inspect_template(light).design
    narrow["safe_area"] = {**narrow["safe_area"], "content": NARROW}
    return {
        "light": (light, inspect_template(light).design),
        "dark": (dark, inspect_template(dark).design),
        "narrow": (light, narrow),
    }


def deck_of(*middle: dict) -> dict:
    title, summary = REGISTRY["title"].sample, REGISTRY["summary"].sample
    slides = [title, *middle, summary]
    while len(slides) < 10:
        slides.insert(-1, REGISTRY["plan"].sample)
    return {"topic": "Sinov", "slides": slides}


def errors_of(slide: dict) -> dict[str, list[str]]:
    if slide["type"] == "ending":  # yakuniy slayd faqat oxirida turadi
        deck = deck_of()
        deck["slides"].append(slide)
        return validate_design(deck)[1]
    _slides, errors = validate_design(deck_of(slide))
    return errors


def png(width: int, height: int) -> bytes:
    out = io.BytesIO()
    Image.new("RGB", (width, height), "#3366AA").save(out, "PNG")
    return out.getvalue()


# --- Registry ---


def test_registry_has_all_planned_types():
    assert set(REGISTRY) >= PHASE_2 | PHASE_3 | SUBJECT
    stages = {item.name: item.stage for item in REGISTRY.values()}
    assert {stages[name] for name in PHASE_2} == {2}
    assert {stages[name] for name in PHASE_3} == {3}
    assert {stages[name] for name in SUBJECT} == {4}
    # Eski JSON type'lari yangi shablonda ham chiziladi — olib tashlangan `table` dan tashqari
    # (u faqat eski maketli shablonda qoldi).
    assert set(DECK_SLIDE_TYPES) - set(REGISTRY) == {"table"}
    assert not {"matching", "table"} & set(REGISTRY)


@pytest.mark.parametrize("name", sorted(REGISTRY))
def test_sample_is_valid_and_has_limits(name):
    item = REGISTRY[name]
    assert errors_of(item.sample) == {}
    assert limits(item.schema)


def test_limits_describe_numbers_and_booleans():
    fields = {f["path"]: f for f in limits(REGISTRY["true_false"].schema)}
    assert fields["statements"] == {"path": "statements", "required": True, "kind": "list",
                                    "min": 1, "max": 6}  # fmt: skip
    assert fields["statements.*"]["kind"] == "text"
    fields = {f["path"]: f for f in limits(REGISTRY["labeled_diagram"].schema)}
    assert fields["labels.*.x"] == {"path": "labels.*.x", "required": True, "kind": "number",
                                    "min": 0, "max": 100}  # fmt: skip
    pie = {f["path"]: f for f in limits(REGISTRY["pie_chart"].schema)}
    assert pie["items.*.value"]["kind"] == "number" and pie["items.*.value"]["min"] == 0
    assert len(describe()["types"]) == len(REGISTRY)


# --- Maxsus tekshiruvlar ---


@pytest.mark.parametrize("latex", [r"\frac{a}{", "$x$", r"\nimadir{x}", "   "])
def test_invalid_formula_is_rejected(latex):
    slide = {**REGISTRY["formula"].sample, "formula": latex}
    code = "required" if not latex.strip() else "invalid_formula"
    assert errors_of(slide) == {"slides.1.formula": [code]}


def test_formula_inside_steps_and_symbols_is_checked():
    slide = copy.deepcopy(REGISTRY["solution_steps"].sample)
    slide["steps"][1]["formula"] = r"\sqrt{"
    assert errors_of(slide) == {"slides.1.steps.1.formula": ["invalid_formula"]}
    slide = copy.deepcopy(REGISTRY["formula"].sample)
    slide["symbols"][0]["symbol"] = "^^"
    assert errors_of(slide) == {"slides.1.symbols.0.symbol": ["invalid_formula"]}


def test_series_lengths_must_match():
    chart = copy.deepcopy(REGISTRY["line_chart"].sample)
    chart["series"][0]["values"] = [1, 2]
    assert errors_of(chart) == {"slides.1.series": ["length_mismatch"]}


def test_fill_blanks_needs_blank():
    slide = copy.deepcopy(REGISTRY["fill_blanks"].sample)
    slide["sentences"][0]["text"] = "Bo'sh joysiz gap."
    assert errors_of(slide) == {"slides.1.sentences.0.text": ["blank_missing"]}


def test_code_limits_and_raw_text():
    base = REGISTRY["code"].sample
    assert errors_of({**base, "code": "x = 1\n" * 17}) == {"slides.1.code": ["too_many_lines"]}
    assert errors_of({**base, "code": "x" * 65}) == {"slides.1.code": ["line_too_long"]}
    assert errors_of({**base, "code": "\n \n"}) == {"slides.1.code": ["required"]}
    # Kodda `<…>` — HTML emas, saqlanadi; tab — 4 bo'shliq, chetdagi bo'sh qatorlar olinadi.
    slides, errors = validate_design(deck_of({**base, "code": "\nif a <b> c:\n\tpass\n"}))
    assert errors == {}
    assert slides[1]["code"] == "if a <b> c:\n    pass"
    # Boshqa maydonlarda HTML tozalanadi.
    slides, _ = validate_design(deck_of({**base, "title": "<b>Kod</b>"}))
    assert slides[1]["title"] == "Kod"


def test_types_and_ranges():
    statements = copy.deepcopy(REGISTRY["true_false"].sample)
    statements["statements"] = statements["statements"] * 2
    assert errors_of(statements) == {"slides.1.statements": ["too_many"]}
    pie = copy.deepcopy(REGISTRY["pie_chart"].sample)
    pie["items"][0]["value"] = 0
    assert errors_of(pie) == {"slides.1.items.0.value": ["out_of_range"]}
    label = copy.deepcopy(REGISTRY["labeled_diagram"].sample)
    label["labels"][0]["x"] = 101
    assert errors_of(label) == {"slides.1.labels.0.x": ["out_of_range"]}
    side = {**REGISTRY["image_text"].sample, "image_side": "top"}
    assert errors_of(side) == {"slides.1.image_side": ["invalid_choice"]}


@pytest.mark.parametrize(
    "asset", ["../secret.png", "images/../a.png", "pdf-books/a.pdf", "images/a.gif", "images/A.png"]
)
def test_image_asset_must_be_an_uploaded_image(asset):
    slide = copy.deepcopy(REGISTRY["image_text"].sample)
    slide["image"]["asset_id"] = asset
    assert errors_of(slide) == {"slides.1.image.asset_id": ["invalid_asset"]}


# --- Chizish ---


def _render(templates, tone: str, deck: dict, images=None):
    data, design = templates[tone]
    slides, errors = validate_design(deck)
    assert errors == {}
    return slides, render_design(data, slides, design, deck["topic"], images=images)


@pytest.mark.parametrize("tone", ["light", "dark", "narrow"])
def test_all_samples_render_without_overflow(templates, tone):
    middle = [
        item.sample for name, item in REGISTRY.items() if name not in ("title", "summary", "ending")
    ]
    for start in range(0, len(middle), 14):
        slides, result = _render(templates, tone, deck_of(*middle[start : start + 14]))
        assert result.overflows == [], [(slides[o.slide]["type"], o.text) for o in result.overflows]


@pytest.mark.parametrize("tone", ["light", "dark", "narrow"])
@pytest.mark.parametrize("index", range(len(extreme_decks())))
def test_longest_text_fits(templates, tone, index):
    slides, result = _render(templates, tone, extreme_decks()[index])
    assert result.overflows == [], [(slides[o.slide]["type"], o.text) for o in result.overflows]


def test_charts_are_native_objects(templates):
    deck = deck_of(*(REGISTRY[name].sample for name in ("bar_chart", "line_chart", "pie_chart")))
    _slides, result = _render(templates, "light", deck)
    prs = PptxFile(io.BytesIO(result.data))
    assert [any(s.has_chart for s in prs.slides[i].shapes) for i in (1, 2, 3)] == [True] * 3


def test_removed_types_are_rejected_and_skipped_when_stored(templates):
    """`matching` va `table` olib tashlangan: yangi JSON'da xato, bazadagi eski taqdimotda esa shu
    slayd tushirib qoldiriladi (qolgani chiziladi)."""
    matching = {"type": "matching", "left": ["a", "b"], "right": ["1", "2"]}
    table = {"type": "table", "title": "T", "columns": ["a", "b"], "rows": [["1", "2"]]}
    assert errors_of(matching) == {"slides.1.type": ["unknown_type"]}
    assert errors_of(table) == {"slides.1.type": ["unknown_type"]}
    stored = deck_of(table, REGISTRY["quote"].sample)["slides"]
    data, design = templates["light"]
    prs = PptxFile(io.BytesIO(render_design(data, stored, design).data))
    assert len(prs.slides) == len(stored) - 1


def test_answers_go_to_notes(templates):
    deck = deck_of(*(REGISTRY[n].sample for n in ("true_false", "fill_blanks")))
    _slides, result = _render(templates, "light", deck)
    notes = [s.notes_slide.notes_text_frame.text for s in PptxFile(io.BytesIO(result.data)).slides]
    assert notes[1] == ""  # true_false — javobsiz ro'yxat
    assert notes[2].startswith("Javoblar") and "1492" in notes[2]


def test_quiz_and_true_false_accept_legacy_json():
    """Bazadagi eski shakl: bitta savol + variantlar, tasdiq + javob — savol/tasdiq matni qoladi."""
    quiz = {"type": "quiz", "question": "Kim?", "options": ["A", "B", "C", "D"], "answer": 1}
    statements = {"type": "true_false", "statements": [{"text": "Yer yumaloq.", "answer": True}]}
    slides, errors = validate_design(deck_of(quiz, statements))
    assert errors == {}
    assert slides[1] == {"type": "quiz", "questions": ["Kim?"]}
    assert slides[2] == {"type": "true_false", "statements": ["Yer yumaloq."]}


def test_quiz_and_true_false_render_legacy_slides(templates):
    """Bazada saqlangan eski shakl (validatsiyasiz) ham chiziladi."""
    quiz = {"type": "quiz", "question": "Kim?", "options": ["A", "B", "C", "D"], "answer": 1}
    statements = {"type": "true_false", "statements": [{"text": "Yer yumaloq.", "answer": True}]}
    deck = deck_of(quiz, statements)
    data, _design = templates["light"]
    result = render_design(data, deck["slides"], _design)
    texts = [
        " ".join(shape.text_frame.text for shape in slide.shapes if shape.has_text_frame)
        for slide in PptxFile(io.BytesIO(result.data)).slides
    ]
    assert "Kim?" in texts[1] and "Yer yumaloq." in texts[2]


def test_formula_is_a_picture(templates):
    _slides, result = _render(templates, "dark", deck_of(REGISTRY["formula"].sample))
    shapes = PptxFile(io.BytesIO(result.data)).slides[1].shapes
    pictures = [s for s in shapes if s.shape_type == MSO_SHAPE_TYPE.PICTURE and s.name == "formula"]
    assert len(pictures) == 1 + len(REGISTRY["formula"].sample["symbols"])


def test_uploaded_image_is_cropped_not_stretched(templates):
    slide = copy.deepcopy(REGISTRY["image_text"].sample)
    slide["image"]["asset_id"] = "images/karavella-1a2b3c4d.png"
    requested = []

    def images(key):
        requested.append(key)
        return png(1600, 400)  # juda keng rasm — yonlari kesiladi

    _slides, result = _render(templates, "light", deck_of(slide), images)
    assert requested == ["images/karavella-1a2b3c4d.png"]
    shapes = PptxFile(io.BytesIO(result.data)).slides[1].shapes
    picture = next(s for s in shapes if s.shape_type == MSO_SHAPE_TYPE.PICTURE)
    assert picture.crop_left > 0 and picture.crop_left == pytest.approx(picture.crop_right)
    assert picture.crop_top == 0


def test_missing_image_gives_space_to_text(templates):
    slide = copy.deepcopy(REGISTRY["image_text"].sample)
    slide["image"]["asset_id"] = "images/yoq-1a2b3c4d.png"
    with_image = copy.deepcopy(slide)
    body = slide["text"][:20]

    def width_of(shapes) -> int:
        return next(s.width for s in shapes if s.has_text_frame and s.text_frame.text[:20] == body)

    def text_width(images):
        _s, result = _render(templates, "light", deck_of(slide), images)
        shapes = PptxFile(io.BytesIO(result.data)).slides[1].shapes
        assert not any(s.shape_type == MSO_SHAPE_TYPE.PICTURE for s in shapes)
        return width_of(shapes)

    # Yuklanmagan (asset_id yo'q) va o'qilmagan rasm — matn butun enni egallaydi.
    wide = text_width(lambda _key: None)
    slide["image"]["asset_id"] = None
    assert text_width(None) == wide
    _s, result = _render(templates, "light", deck_of(with_image), lambda _key: png(800, 600))
    shapes = PptxFile(io.BytesIO(result.data)).slides[1].shapes
    assert width_of(shapes) < wide * 0.7


def test_extreme_slide_covers_every_type():
    for name in REGISTRY:
        assert extreme_slide(name)["type"] == name
    covered = {s["type"] for deck in extreme_decks() for s in deck["slides"]}
    assert covered == set(REGISTRY)


def test_ending_slide_only_last_and_after_summary():
    ending = REGISTRY["ending"].sample
    deck = deck_of()
    deck["slides"].append(ending)
    assert validate_design(deck)[1] == {}
    middle = deck_of(ending)
    assert "ending_only_last" in validate_design(middle)[1]["slides.1.type"]


def test_ending_description_has_grade_and_topic():
    from apps.presentations.deck.render import ending_slide

    assert ending_slide(8, "Kashfiyotlar")["description"] == "8-sinf · Kashfiyotlar"
    assert "description" not in ending_slide(None, "")
    assert len(ending_slide(8, "x" * 300)["description"]) <= 120
