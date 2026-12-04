"""Slayd turlari — Pydantic discriminated union (`type`). Backend uchun yagona manba.

OpenAPI'ga `drf_spectacular.contrib.pydantic` orqali chiqadi, frontend tiplari `make types` bilan
generatsiya qilinadi (`components["schemas"]["GraphSlide"]` …). Matnda faqat `**qalin**`, `*kursiv*`
va `$LaTeX$`; HTML yozishdan oldin `sanitize.strip_html_deep` bilan olib tashlanadi.
"""

import re
from typing import Annotated, Literal

from pydantic import (
    AfterValidator,
    BaseModel,
    ConfigDict,
    Field,
    RootModel,
    StringConstraints,
    TypeAdapter,
    ValidationInfo,
    field_validator,
    model_validator,
)
from pydantic_core import PydanticCustomError

from .expr import RESERVED, ExprError, compile_expr

# --- Umumiy maydonlar ---


def _balanced_math(value: str) -> str:
    # `\$` — oddiy dollar belgisi; qolgan `$` juft bo'lishi kerak.
    if len(re.findall(r"(?<!\\)\$", value)) % 2:
        raise PydanticCustomError("math_unbalanced", "Unbalanced $…$ math.")
    return value


def _text(max_length: int):
    return Annotated[
        str,
        StringConstraints(strip_whitespace=True, min_length=1, max_length=max_length),
        AfterValidator(_balanced_math),
    ]


Short = _text(80)
Line = _text(200)
Para = _text(600)

# Teskari slash taqiqlanadi: brauzer `/\evil.com` ni `//evil.com` (boshqa domen) deb o'qiydi.
_LINK = re.compile(r"^(?:/(?![/\\])[^\s<>\"'\\]*|https://[^\s<>\"'\\]+)$")


def _link(value: str) -> str:
    if not _LINK.match(value):
        raise PydanticCustomError("invalid_link", "Only site paths or https:// links.")
    return value


Link = Annotated[
    str,
    StringConstraints(strip_whitespace=True, min_length=1, max_length=500),
    AfterValidator(_link),
]
SlideId = Annotated[str, StringConstraints(pattern=r"^[a-z0-9][a-z0-9-]{0,31}$")]
ParamKey = Annotated[str, StringConstraints(pattern=r"^[a-z][a-z0-9_]{0,11}$")]
Pct = Annotated[float, Field(ge=0, le=100)]


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


def _check_expr(source: str, variables: set[str]) -> None:
    try:
        compile_expr(source, variables)
    except ExprError as exc:
        raise PydanticCustomError(exc.code, "Invalid expression.") from exc


class Param(Strict):
    """Slayder: `key` ifodada o'zgaruvchi nomi (`a`, `t0`), `label` — ekrandagi nomi."""

    key: ParamKey
    label: Short
    unit: Annotated[str, StringConstraints(max_length=16)] = ""
    min: float
    max: float
    step: Annotated[float, Field(gt=0)]
    value: float

    @field_validator("key")
    @classmethod
    def _not_reserved(cls, value: str) -> str:
        if value in RESERVED or value == "x":
            raise PydanticCustomError("param_key_reserved", "Reserved name.")
        return value

    @model_validator(mode="after")
    def _range(self):
        if self.min >= self.max:
            raise PydanticCustomError("range_invalid", "min must be < max.")
        if not self.min <= self.value <= self.max:
            raise PydanticCustomError("value_out_of_range", "value outside min..max.")
        return self


def _unique_keys(params: list[Param]) -> list[Param]:
    keys = [param.key for param in params]
    if len(keys) != len(set(keys)):
        raise PydanticCustomError("duplicate_key", "Parameter keys must be unique.")
    return params


class SlideBase(Strict):
    id: SlideId


# --- Oddiy slaydlar ---


class TitleSlide(SlideBase):
    type: Literal["title"]
    kicker: Short | None = None
    title: Line
    intro: _text(300)
    goals: Annotated[list[Line], Field(min_length=2, max_length=3)]


class BulletsSlide(SlideBase):
    type: Literal["bullets"]
    heading: Line
    items: Annotated[list[Line], Field(min_length=1, max_length=6)]


class GlossaryDemo(Strict):
    """Slayder bilan jonli misol: `expr` da o'zgaruvchi `n`; `template` da `{n}`, `{result}`
    va (berilsa `sign_labels`) `{sign}` o'rniga qiymat qo'yiladi."""

    label: Short
    min: float
    max: float
    step: Annotated[float, Field(gt=0)]
    value: float
    expr: Annotated[str, StringConstraints(max_length=200)]
    template: Line
    sign_labels: "SignLabels | None" = None

    @model_validator(mode="after")
    def _valid(self):
        if self.min >= self.max:
            raise PydanticCustomError("range_invalid", "min must be < max.")
        if not self.min <= self.value <= self.max:
            raise PydanticCustomError("value_out_of_range", "value outside min..max.")
        return self

    @field_validator("expr")
    @classmethod
    def _expr(cls, value: str) -> str:
        _check_expr(value, {"n"})
        return value


class SignLabels(Strict):
    negative: Short
    zero: Short
    positive: Short


class GlossaryItem(Strict):
    symbol: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=12)]
    name: Short
    rule: Line
    example: Line | None = None
    demo: GlossaryDemo | None = None


class GlossarySlide(SlideBase):
    type: Literal["glossary"]
    heading: Line
    items: Annotated[list[GlossaryItem], Field(min_length=2, max_length=6)]


class Step(Strict):
    title: Short
    body: Line
    final: bool = False


class StepsSlide(SlideBase):
    type: Literal["steps"]
    heading: Line
    steps: Annotated[list[Step], Field(min_length=2, max_length=6)]


class QuizQuestion(Strict):
    question: Line
    options: Annotated[list[Short], Field(min_length=2, max_length=4)]
    answer: Annotated[int, Field(ge=0)]
    explanation: Line

    @field_validator("answer")
    @classmethod
    def _answer_in_options(cls, value: int, info: ValidationInfo) -> int:
        options = info.data.get("options")
        if options is not None and value >= len(options):
            raise PydanticCustomError("answer_out_of_range", "answer must index options.")
        return value


class QuizSlide(SlideBase):
    type: Literal["quiz"]
    heading: Line
    questions: Annotated[list[QuizQuestion], Field(min_length=3, max_length=5)]


class RecapCard(Strict):
    big: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=24)]
    title: Short
    text: Line


class RecapSlide(SlideBase):
    type: Literal["recap"]
    heading: Line
    cards: Annotated[list[RecapCard], Field(min_length=3, max_length=3)]


class GoodbyeSlide(SlideBase):
    type: Literal["goodbye"]
    summary: Annotated[list[Line], Field(min_length=3, max_length=3)]
    practice_link: Link | None = None
    next_topic_link: Link | None = None
    farewell: Line


class ImageSlide(SlideBase):
    type: Literal["image"]
    heading: Line
    image_url: Link
    alt: Line
    caption: Line | None = None


class CompareRow(Strict):
    label: Short | None = None
    left: Line
    right: Line


class CompareSlide(SlideBase):
    type: Literal["compare"]
    heading: Line
    left_title: Short
    right_title: Short
    rows: Annotated[list[CompareRow], Field(min_length=2, max_length=6)]


# --- Interaktiv slaydlar ---


class GraphSlide(SlideBase):
    """`y = expr(x, params…)` grafigi, parametr slayderlari, ildiz/cho'qqi tugmalari."""

    type: Literal["graph"]
    heading: Line
    caption: Line | None = None
    params: Annotated[list[Param], Field(max_length=4), AfterValidator(_unique_keys)] = Field(
        default_factory=list
    )
    expr: Annotated[str, StringConstraints(max_length=200)]
    x_range: tuple[float, float] = (-6.0, 6.0)
    y_range: tuple[float, float] = (-6.0, 10.0)
    show_roots: bool = True
    show_vertex: bool = False

    @field_validator("expr")
    @classmethod
    def _expr(cls, value: str, info: ValidationInfo) -> str:
        params = info.data.get("params")
        if params is not None:
            _check_expr(value, {"x", *(param.key for param in params)})
        return value

    @field_validator("x_range", "y_range")
    @classmethod
    def _range(cls, value: tuple[float, float]) -> tuple[float, float]:
        if value[0] >= value[1]:
            raise PydanticCustomError("range_invalid", "Range min must be < max.")
        return value


class FormulaResult(Strict):
    label: Short
    unit: Annotated[str, StringConstraints(max_length=16)] = ""
    decimals: Annotated[int, Field(ge=0, le=6)] = 2


class FormulaLabSlide(SlideBase):
    """Formula + slayderlar → jonli natija (masalan, xarita masshtabi: sm → km)."""

    type: Literal["formulaLab"]
    heading: Line
    formula_latex: Annotated[str, StringConstraints(strip_whitespace=True, max_length=200)]
    inputs: Annotated[list[Param], Field(min_length=1, max_length=4), AfterValidator(_unique_keys)]
    expr: Annotated[str, StringConstraints(max_length=200)]
    result: FormulaResult

    @field_validator("expr")
    @classmethod
    def _expr(cls, value: str, info: ValidationInfo) -> str:
        inputs = info.data.get("inputs")
        if inputs is not None:
            _check_expr(value, {param.key for param in inputs})
        return value


class CircleShape(Strict):
    shape: Literal["circle"]
    cx: Pct
    cy: Pct
    r: Annotated[float, Field(gt=0, le=50)]


class RectShape(Strict):
    shape: Literal["rect"]
    x: Pct
    y: Pct
    w: Annotated[float, Field(gt=0, le=100)]
    h: Annotated[float, Field(gt=0, le=100)]


class PolygonShape(Strict):
    shape: Literal["polygon"]
    points: Annotated[list[tuple[Pct, Pct]], Field(min_length=3, max_length=20)]


HotspotShape = Annotated[CircleShape | RectShape | PolygonShape, Field(discriminator="shape")]


class HotspotRegion(Strict):
    """Koordinatalar rasm o'lchamiga nisbatan foizda (0–100)."""

    id: SlideId
    label: Short
    text: Line
    area: HotspotShape


class HotspotsSlide(SlideBase):
    type: Literal["hotspots"]
    heading: Line
    image_url: Link
    alt: Line
    regions: Annotated[list[HotspotRegion], Field(min_length=2, max_length=10)]

    @model_validator(mode="after")
    def _unique(self):
        ids = [region.id for region in self.regions]
        if len(ids) != len(set(ids)):
            raise PydanticCustomError("duplicate_id", "Region ids must be unique.")
        return self


class TimelineEvent(Strict):
    year: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=20)]
    title: Short
    text: Line


class TimelineSlide(SlideBase):
    type: Literal["timeline"]
    heading: Line
    events: Annotated[list[TimelineEvent], Field(min_length=3, max_length=10)]


class FlipCard(Strict):
    front: Short
    back: Line


class FlipcardsSlide(SlideBase):
    type: Literal["flipcards"]
    heading: Line
    cards: Annotated[list[FlipCard], Field(min_length=2, max_length=8)]


class MatchPair(Strict):
    term: Short
    definition: Line


class MatchSlide(SlideBase):
    type: Literal["match"]
    heading: Line
    pairs: Annotated[list[MatchPair], Field(min_length=3, max_length=6)]


SLIDE_MODELS = (
    TitleSlide,
    BulletsSlide,
    GlossarySlide,
    StepsSlide,
    QuizSlide,
    RecapSlide,
    GoodbyeSlide,
    ImageSlide,
    CompareSlide,
    GraphSlide,
    FormulaLabSlide,
    HotspotsSlide,
    TimelineSlide,
    FlipcardsSlide,
    MatchSlide,
)
SLIDE_TYPES: tuple[str, ...] = tuple(
    model.model_fields["type"].annotation.__args__[0] for model in SLIDE_MODELS
)
INTERACTIVE_TYPES = frozenset({"graph", "formulaLab", "hotspots", "timeline", "flipcards", "match"})

Slide = Annotated[
    TitleSlide
    | BulletsSlide
    | GlossarySlide
    | StepsSlide
    | QuizSlide
    | RecapSlide
    | GoodbyeSlide
    | ImageSlide
    | CompareSlide
    | GraphSlide
    | FormulaLabSlide
    | HotspotsSlide
    | TimelineSlide
    | FlipcardsSlide
    | MatchSlide,
    Field(discriminator="type"),
]
SLIDE_ADAPTER: TypeAdapter = TypeAdapter(Slide)


class PresentationSlides(RootModel[list[Slide]]):
    """OpenAPI uchun: slaydlar ro'yxati (discriminated union)."""


GlossaryDemo.model_rebuild()
