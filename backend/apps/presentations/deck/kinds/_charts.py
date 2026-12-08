"""PowerPoint'ning o'z diagrammalari (python-pptx chart): ranglar va shriftlar uslubdan."""

from typing import Annotated

from pptx.chart.data import CategoryChartData, ChartData
from pptx.dml.color import RGBColor
from pptx.enum.chart import XL_CHART_TYPE, XL_LABEL_POSITION, XL_LEGEND_POSITION
from pptx.util import Pt
from pydantic import Field, FiniteFloat, field_validator

from .. import typography as typo
from ..canvas import Canvas
from ..geometry import Box
from ..style import mix
from . import Heading, Strict, text
from ._parts import length_mismatch

Value = Annotated[FiniteFloat, Field(ge=-1e12, le=1e12)]


class Series(Strict):
    name: text(30)
    values: Annotated[list[Value], Field(min_length=2, max_length=10)]


class CategorySchema(Strict):
    """Ustunli va chiziqli diagramma uchun umumiy: toifalar va 1–3 qator qiymatlar."""

    title: Heading
    unit: text(16) | None = None
    categories: Annotated[list[text(24)], Field(min_length=2, max_length=10)]
    series: Annotated[list[Series], Field(min_length=1, max_length=3)]

    @field_validator("series")
    @classmethod
    def _lengths(cls, series, info):
        categories = info.data.get("categories")
        if categories and any(len(item.values) != len(categories) for item in series):
            raise length_mismatch()
        return series


def palette(ctx: Canvas, count: int) -> list[str]:
    style = ctx.style
    base = [style.accent, style.accent2, mix(style.accent, style.card_text, 0.45)]
    out = []
    for index in range(count):
        color = base[index % len(base)]
        if index >= len(base):
            color = mix(color, "FFFFFF", 0.35)
        out.append(color)
    return out


def _style_text(chart, ctx: Canvas, size: float) -> None:
    chart.font.size = Pt(ctx.pt(max(size, typo.FLOOR)))
    chart.font.name = ctx.style.body_font
    chart.font.color.rgb = RGBColor.from_string(ctx.style.card_text)


def chart_box(ctx: Canvas, body: Box) -> Box:
    """Diagramma karta ustida (fon rasmi ustida ham o'qiladi)."""
    ctx.card(body)
    return body.shrink(0.02 / ctx.aspect, 0.025)


def category_chart(ctx: Canvas, body: Box, slide: dict, kind: str):
    data = CategoryChartData()
    data.categories = slide["categories"]
    for item in slide["series"]:
        data.add_series(item["name"], item["values"])
    chart_type = {
        "bar": XL_CHART_TYPE.COLUMN_CLUSTERED,
        "line": XL_CHART_TYPE.LINE_MARKERS,
    }[kind]
    box = chart_box(ctx, body)
    frame = ctx.slide.shapes.add_chart(chart_type, *ctx._emu(box), data)
    chart = frame.chart
    _style_text(chart, ctx, 14 if len(slide["categories"]) <= 6 else 12)
    many = len(slide["series"]) > 1
    chart.has_legend = many
    if many:
        chart.legend.position = XL_LEGEND_POSITION.BOTTOM
        chart.legend.include_in_layout = False
    colors = palette(ctx, len(slide["series"]))
    plot = chart.plots[0]
    for series, color in zip(plot.series, colors, strict=True):
        rgb = RGBColor.from_string(color)
        if kind == "bar":
            series.format.fill.solid()
            series.format.fill.fore_color.rgb = rgb
        else:
            series.format.line.color.rgb = rgb
            series.format.line.width = Pt(ctx.pt(3))
            series.smooth = False
            series.marker.format.fill.solid()
            series.marker.format.fill.fore_color.rgb = rgb
    if kind == "bar":
        plot.gap_width = 60
        if not many and len(slide["categories"]) <= 8:
            plot.has_data_labels = True
            labels = plot.data_labels
            labels.position = XL_LABEL_POSITION.OUTSIDE_END
            labels.font.size = Pt(ctx.pt(typo.FLOOR))
    axis = chart.value_axis
    axis.has_major_gridlines = True
    axis.major_gridlines.format.line.color.rgb = RGBColor.from_string(
        mix(ctx.style.card, ctx.style.card_text, 0.2)
    )
    if slide.get("unit"):
        axis.has_title = True
        axis.axis_title.text_frame.text = slide["unit"]
        axis.axis_title.text_frame.paragraphs[0].runs[0].font.size = Pt(ctx.pt(typo.FLOOR))
    return chart


def pie_chart(ctx: Canvas, body: Box, items: list[dict]):
    data = ChartData()
    data.categories = [item["label"] for item in items]
    data.add_series("", [item["value"] for item in items])
    box = chart_box(ctx, body)
    frame = ctx.slide.shapes.add_chart(XL_CHART_TYPE.PIE, *ctx._emu(box), data)
    chart = frame.chart
    _style_text(chart, ctx, 14)
    chart.has_legend = True
    chart.legend.position = XL_LEGEND_POSITION.RIGHT
    chart.legend.include_in_layout = False
    plot = chart.plots[0]
    plot.has_data_labels = True
    labels = plot.data_labels
    labels.number_format = "0%"
    labels.number_format_is_linked = False
    labels.show_percentage = True
    labels.show_value = False
    labels.position = XL_LABEL_POSITION.CENTER
    labels.font.size = Pt(ctx.pt(typo.FLOOR))
    labels.font.bold = True
    colors = palette(ctx, len(items))
    for point, color in zip(plot.series[0].points, colors, strict=True):
        point.format.fill.solid()
        point.format.fill.fore_color.rgb = RGBColor.from_string(color)
    labels.font.color.rgb = RGBColor.from_string("FFFFFF")
    return chart
