"""Masala va bosqichma-bosqich yechim: shart, 1–6 qadam (matn + ixtiyoriy formula), javob."""

from typing import Annotated, Literal

from pydantic import Field

from .. import typography as typo
from ..canvas import Canvas
from ..geometry import Box
from ..style import readable_on
from . import Heading, Strict, text
from ._parts import badge, latex

NAME = "solution_steps"
BACKGROUND = "content"


class Step(Strict):
    text: text(60)
    formula: latex(80) | None = None


class Schema(Strict):
    type: Literal["solution_steps"]
    title: Heading
    problem: text(160)
    steps: Annotated[list[Step], Field(min_length=1, max_length=4)]
    answer: text(80) | None = None


SAMPLE = {
    "type": "solution_steps",
    "title": "Masala yechimi",
    "problem": "Tenglamani yeching: x² − 5x + 6 = 0",
    "steps": [
        {"text": "Koeffitsiyentlarni aniqlaymiz", "formula": r"a = 1,\; b = -5,\; c = 6"},
        {"text": "Diskriminantni hisoblaymiz", "formula": r"D = 25 - 24 = 1"},
        {"text": "Ildizlarni topamiz", "formula": r"x_{1,2} = \frac{5 \pm 1}{2}"},
    ],
    "answer": "x₁ = 3, x₂ = 2",
}


def render(ctx: Canvas, slide: dict) -> None:
    body = ctx.heading(slide["title"])
    style = ctx.style
    problem_h = min(0.12, body.h * 0.2)
    problem = Box(body.x, body.y, body.w, problem_h)
    ctx.card(problem)
    ctx.text(
        problem.shrink(0.025 / ctx.aspect, 0.015),
        slide["problem"],
        max_pt=typo.BODY_MAX,
        min_pt=typo.FLOOR,
        bold=True,
        color=style.card_text,
        anchor="middle",
    )
    answer = slide.get("answer")
    answer_h = min(0.09, body.h * 0.15) if answer else 0
    top = problem.bottom + 0.02
    bottom = body.bottom - (answer_h + 0.02 if answer else 0)
    steps = slide["steps"]
    gap = 0.012
    row_h = min((bottom - top - gap * (len(steps) - 1)) / len(steps), 0.14)
    rows = [Box(body.x, top + i * (row_h + gap), body.w, row_h) for i in range(len(steps))]
    mark = min(row_h * 0.7, 0.06)
    has_formula = any(step.get("formula") for step in steps)
    text_share = 0.5 if has_formula else 1.0
    left = 0.02 / ctx.aspect + mark / ctx.aspect + 0.015 / ctx.aspect
    text_boxes = [Box(r.x + left, r.y + 0.004, (r.w - left) * text_share - 0.01, r.h - 0.008)
                  for r in rows]  # fmt: skip
    size = ctx.fit_pt([(b, s["text"]) for b, s in zip(text_boxes, steps, strict=True)],
                      max_pt=typo.BODY_MAX, min_pt=typo.FLOOR)  # fmt: skip
    for index, (step, row, box) in enumerate(zip(steps, rows, text_boxes, strict=True), start=1):
        ctx.card(row)
        badge(ctx, Box(row.x + 0.015 / ctx.aspect, row.y + (row.h - mark) / 2, mark / ctx.aspect,
                       mark), str(index))  # fmt: skip
        ctx.text(box, step["text"], max_pt=size, min_pt=size, color=style.card_text,
                 anchor="middle")  # fmt: skip
        if step.get("formula"):
            space = Box(
                box.right + 0.01, row.y + 0.006, row.right - box.right - 0.02, row.h - 0.012
            )
            ctx.formula(
                space,
                step["formula"],
                max_pt=typo.BODY_MAX,
                min_pt=typo.FLOOR,
                color=style.card_text,
                align="left",
            )
    if answer:
        box = Box(body.x, body.bottom - answer_h, body.w, answer_h)
        ctx.card(box, style.accent)
        ctx.text(
            box.shrink(0.025 / ctx.aspect, 0.01),
            "Javob: " + answer,
            max_pt=typo.BODY_MAX,
            min_pt=typo.FLOOR,
            heading=True,
            color=readable_on(style.accent),
            anchor="middle",
        )
