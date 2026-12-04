"""Sof qoidalar: slayd sxemalari, to'plam qoidalari, HTML tozalash, ifoda grammatikasi (bazasiz)."""

import math

import pytest

from apps.presentations.expr import ExprError, compile_expr, evaluate
from apps.presentations.rules import count_words, slide_words, validate_slides
from apps.presentations.sanitize import strip_html
from apps.presentations.schemas import SLIDE_TYPES

from .conftest import contract, sample_slides


def _errors(slides, publish=True):
    return validate_slides(slides, publish=publish)[1]


def _bullets(n: int) -> dict:
    return {"id": f"b{n}", "type": "bullets", "heading": f"Bo'lim {n}", "items": ["Matn"]}


@pytest.mark.parametrize("subject", ["math", "bio", "tarix", "geo"])
def test_seed_decks_are_publishable(subject):
    slides = sample_slides(subject)
    assert len(slides) == 13
    assert _errors(slides) == {}


def test_seed_decks_cover_every_slide_type():
    used = {slide["type"] for s in ("math", "bio", "tarix", "geo") for slide in sample_slides(s)}
    assert used >= set(SLIDE_TYPES) - {"image"}


def test_thirteen_slides_ok():
    assert _errors(sample_slides()) == {}


def test_eleven_slides_rejected():
    slides = sample_slides()
    del slides[2:4]
    assert len(slides) == 11
    assert _errors(slides)["slides"] == ["deck_too_short"]


def test_fifteen_slides_rejected():
    slides = sample_slides()
    slides[2:2] = [_bullets(1), _bullets(2)]
    assert len(slides) == 15
    assert _errors(slides)["slides"] == ["deck_too_long"]


def test_twelve_and_fourteen_ok():
    slides = sample_slides()
    assert _errors([*slides[:2], *slides[3:]]) == {}
    assert _errors([*slides[:2], _bullets(1), *slides[2:]]) == {}


def test_missing_goodbye_rejected():
    slides = sample_slides()
    slides[-1] = _bullets(9)
    assert _errors(slides) == {"slides.12.type": ["last_slide_must_be_goodbye"]}


def test_first_slide_not_title_rejected():
    slides = sample_slides()
    slides[0], slides[2] = slides[2], slides[0]
    errors = _errors(slides)
    assert errors["slides.0.type"] == ["first_slide_must_be_title"]
    assert errors["slides.2.type"] == ["title_only_first"]


def test_interactive_and_quiz_required():
    slides = [s for s in sample_slides() if s["type"] in ("title", "goodbye", "bullets", "steps")]
    slides[1:1] = [_bullets(n) for n in range(8)]
    errors = _errors(slides)
    assert set(errors["slides"]) == {"interactive_required", "quiz_required"}


def test_draft_skips_deck_rules_but_checks_slides():
    assert _errors([_bullets(1)], publish=False) == {}
    assert _errors([{"id": "x", "type": "bullets", "heading": "", "items": []}], publish=False) == {
        "slides.0.heading": ["required"],
        "slides.0.items": ["too_few"],
    }


def test_too_many_words_per_slide():
    slides = sample_slides()
    slides[2] = {
        "id": "b",
        "type": "bullets",
        "heading": "Uzun",
        "items": [" ".join(["so'z"] * 30)] * 5,
    }
    assert _errors(slides) == {"slides.2": ["too_many_words"]}


def test_html_is_stripped_on_write():
    slides = sample_slides()
    slides[2]["heading"] = "<b>Kvadrat</b> <script>alert(1)</script>tenglama<img src=x onerror=y>"
    slides[2]["items"][0] = "$a<b$ va $c>d$ <!-- izoh -->qoladi"
    cleaned, errors = validate_slides(slides, publish=True)
    assert errors == {}
    assert cleaned[2]["heading"] == "Kvadrat tenglama"
    assert cleaned[2]["items"][0] == "$a<b$ va $c>d$ qoladi"


def test_strip_html_nested_trick():
    assert "<" not in strip_html("<scr<b>ipt>x</scr</b>ipt>")


@pytest.mark.parametrize(
    ("patch", "path", "code"),
    [
        ({"expr": "a x^2 + zz"}, "slides.5.expr", "expr_unknown_name"),
        ({"expr": "a x^2 +"}, "slides.5.expr", "expr_syntax"),
        ({"x_range": [3, 1]}, "slides.5.x_range", "range_invalid"),
        ({"heading": "$x^2"}, "slides.5.heading", "math_unbalanced"),
        ({"extra": 1}, "slides.5.extra", "unknown_field"),
    ],
)
def test_graph_field_errors(patch, path, code):
    slides = sample_slides()
    assert slides[5]["type"] == "graph"
    slides[5].update(patch)
    assert _errors(slides) == {path: [code]}


@pytest.mark.parametrize(
    "link",
    [
        "javascript:alert(1)",
        "//evil.example",
        "/\\evil.example",
        "https://ok.example\\x",
        "http://plain.example",
        "data:text/html,x",
    ],
)
def test_bad_links_rejected(link):
    slides = sample_slides()
    slides[-1]["practice_link"] = link
    assert _errors(slides) == {"slides.12.practice_link": ["invalid_link"]}


def test_good_links_accepted():
    slides = sample_slides()
    slides[-1]["practice_link"] = "/darsliklar/9/algebra/oqish?page=3"
    slides[-1]["next_topic_link"] = "https://darslik365.uz/games"
    assert _errors(slides) == {}


def test_quiz_answer_out_of_range():
    slides = sample_slides()
    slides[10]["questions"][1]["answer"] = 7
    assert _errors(slides) == {"slides.10.questions.1.answer": ["answer_out_of_range"]}


def test_unknown_type_and_duplicate_id():
    slides = sample_slides()
    slides[3] = {"id": "x", "type": "video"}
    slides[4]["id"] = slides[2]["id"]
    errors = _errors(slides)
    assert errors["slides.3.type"] == ["unknown_type"]
    assert errors["slides.4.id"] == ["duplicate_id"]


def test_title_slide_field_errors_keep_their_name():
    # `title` — slayd turi ham, maydon nomi ham: xato yo'li `slides.0` ga qisqarmasin.
    slide = {"id": "t", "type": "title", "intro": "Kirish", "goals": ["Bir", "Ikki"]}
    assert _errors([slide], publish=False) == {"slides.0.title": ["required"]}


def test_hotspot_shape_errors():
    slides = sample_slides("bio")
    region = slides[3]["regions"][0]
    region["area"] = {"shape": "circle", "cx": 150, "cy": 50, "r": 5}
    assert _errors(slides) == {"slides.3.regions.0.area.cx": ["out_of_range"]}


def test_param_rules():
    slides = sample_slides()
    params = slides[5]["params"]
    params[0]["value"] = 99
    params[1]["key"] = "pi"
    params[2]["key"] = "a"
    errors = _errors(slides)
    assert errors["slides.5.params.0"] == ["value_out_of_range"]
    assert errors["slides.5.params.1.key"] == ["param_key_reserved"]


def test_not_a_list():
    assert _errors({"slides": 1}) == {"slides": ["invalid_type"]}


# --- Umumiy kontrakt fayllari (frontend bilan bir xil) ---


@pytest.mark.parametrize("case", contract("presentation-expr.json")["cases"])
def test_expr_contract(case):
    if "error" in case:
        with pytest.raises(ExprError) as exc:
            compile_expr(case["expr"], case["vars"].keys())
        assert exc.value.code == case["error"]
        return
    value = evaluate(case["expr"], case["vars"])
    if case["value"] is None:
        assert math.isnan(value)
    else:
        assert value == pytest.approx(case["value"])


@pytest.mark.parametrize("case", contract("presentation-rules.json")["word_cases"])
def test_word_count_contract(case):
    assert count_words(case["text"]) == case["words"]


@pytest.mark.parametrize("case", contract("presentation-rules.json")["slide_word_cases"])
def test_slide_word_count_contract(case):
    assert slide_words(case["slide"]) == case["words"]


def test_rules_contract_constants():
    from apps.presentations import rules
    from apps.presentations.schemas import INTERACTIVE_TYPES

    data = contract("presentation-rules.json")
    assert data["min_slides"] == rules.MIN_SLIDES
    assert data["max_slides"] == rules.MAX_SLIDES
    assert data["max_words_per_slide"] == rules.MAX_WORDS_PER_SLIDE
    assert set(data["interactive_types"]) == INTERACTIVE_TYPES
