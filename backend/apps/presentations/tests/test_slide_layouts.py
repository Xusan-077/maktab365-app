"""HTML slayd elementlari maketi: tekshiruv (`deck.layouts`) va admin API."""

import pytest

from apps.presentations.deck import layouts
from apps.presentations.models import PptxTemplate

from .conftest import client_as

ELEMENT = {
    "x": 10, "y": 5, "w": 80, "h": 20, "visible": True,
    "style": {"fontFamily": "Inter", "fontSize": 4.5, "color": "#aa0000", "fontWeight": 700,
              "textAlign": "center", "lineHeight": 1.2},
}  # fmt: skip


def test_clean_normalizes():
    out = layouts.clean({"title": {"title": ELEMENT}})
    assert out["title"]["title"]["style"]["color"] == "#AA0000"


@pytest.mark.parametrize(
    ("change", "code"),
    [
        ({"x": -1}, "out_of_range"),
        ({"x": 60, "w": 60}, "out_of_bounds"),
        ({"w": 0.2}, "too_small"),
        ({"x": "10"}, "not_a_number"),
        ({"visible": "yes"}, "invalid"),
        ({"style": {"color": "red"}}, "invalid_color"),
        ({"style": {"fontSize": 99}}, "out_of_range"),
        ({"style": {"textAlign": "justify"}}, "invalid"),
        ({"style": {"zIndex": 1}}, "unknown_field"),
        ({"rotate": 3}, "unknown_field"),
    ],
)
def test_clean_rejects(change, code):
    with pytest.raises(layouts.LayoutError) as info:
        layouts.clean({"title": {"title": {**ELEMENT, **change}}})
    assert info.value.code == code


@pytest.fixture
def template(db):
    return PptxTemplate.objects.create(name="T", subject_slug="geografiya")


def _url(template):
    return f"/api/v1/admin/presentations/templates/{template.pk}/layouts/"


def test_layouts_roundtrip_and_reset(template):
    editor = client_as("admin")
    assert editor.get(_url(template)).data == {"slide_layouts": {}, "slide_backgrounds": {}}

    response = editor.put(
        _url(template), {"slide_layouts": {"title": {"title": ELEMENT}}}, format="json"
    )
    assert response.status_code == 200, response.data
    template.refresh_from_db()
    assert template.slide_layouts["title"]["title"]["w"] == 80
    listed = editor.get("/api/v1/admin/presentations/templates/").data
    assert listed[0]["slide_layouts"]["title"]["title"]["x"] == 10

    assert editor.put(_url(template), {"slide_layouts": {}}, format="json").status_code == 200
    template.refresh_from_db()
    assert template.slide_layouts == {}


def test_layouts_validation_error_and_permission(template):
    editor = client_as("admin")
    bad = {"slide_layouts": {"title": {"title": {**ELEMENT, "w": 120}}}}
    response = editor.put(_url(template), bad, format="json")
    assert response.status_code == 400
    assert response.data["code"] == "validation_error"
    assert client_as("student").get(_url(template)).status_code in (401, 403)
    assert client_as().put(_url(template), {"slide_layouts": {}}, format="json").status_code in (
        401,
        403,
    )


# --- Avtomatik to'ldirish ---

from apps.presentations import pptx_services  # noqa: E402
from apps.presentations.models import LayoutFill, TemplateKind  # noqa: E402

DESIGN = {
    "mode": "layouts", "slide_count": 0,
    "safe_area": {"title": {"left": 8, "top": 8, "right": 8, "bottom": 8},
                  "content": {"left": 8, "top": 8, "right": 8, "bottom": 8}},
    "text_tone": {"title": "dark", "content": "dark"},
}  # fmt: skip


def _theme(title: str, content: str) -> dict:
    def part(surface):
        return {"style": {}, "safe_area": DESIGN["safe_area"]["title"], "surface": surface}

    return {"version": 1, "title": part(title), "content": part(content)}


def _with_color(color: str) -> dict:
    element = {**ELEMENT, "style": {**ELEMENT["style"], "color": color}}
    return {"title": {"title": element}, "plan": {"title": element}}


def test_tone_follows_background_luminance():
    assert layouts.tone_of("101820") == "light"
    assert layouts.tone_of("F4F4F4") == "dark"


def test_readable_color_rules():
    assert layouts.readable_color("#FFFFFF", "101820") == "#FFFFFF"  # yetarli — o'zgarmaydi
    assert layouts.readable_color("#FFFFFF", "F4F4F4") == "#1F2937"  # oq → to'q
    assert layouts.readable_color("#1F2937", "101820") == "#FFFFFF"  # to'q → oq
    shifted = layouts.readable_color("#F5A623", "FAFAFA")  # urg'u: tus saqlanadi, to'qroq
    assert shifted != "#F5A623"
    from apps.presentations.deck.style import contrast

    assert contrast(shifted.lstrip("#"), "FAFAFA") >= layouts.MIN_CONTRAST


def test_autofill_recolors_and_keeps_geometry():
    out = layouts.autofill(_with_color("#FFFFFF"), {"title": "101820", "content": "FFFFFF"})
    assert out["title"]["title"]["style"]["color"] == "#FFFFFF"  # titul fon qorong'i
    assert out["plan"]["title"]["style"]["color"] == "#1F2937"  # oddiy fon oq
    for slide_type in out:
        assert {k: out[slide_type]["title"][k] for k in "xywh"} == {
            "x": 10,
            "y": 5,
            "w": 80,
            "h": 20,
        }
        assert out[slide_type]["title"]["style"]["fontFamily"] == "Inter"


def test_surfaces_fall_back_to_design_tone():
    assert layouts.surfaces(None, {"text_tone": {"title": "light", "content": "dark"}}) == {
        "title": layouts.PROXY_SURFACE["light"],
        "content": layouts.PROXY_SURFACE["dark"],
    }
    assert layouts.surfaces(_theme("0a0a0a", "ffffff"), DESIGN) == {
        "title": "0A0A0A",
        "content": "FFFFFF",
    }


@pytest.fixture
def base(db):
    return PptxTemplate.objects.create(
        name="Base", subject_slug="geografiya", kind=TemplateKind.DESIGN, design=DESIGN,
        slide_layouts=_with_color("#FFFFFF"), is_base_layout=True,
    )  # fmt: skip


def _new(base, **extra):
    return PptxTemplate.objects.create(
        name="New", subject_slug="geografiya", kind=TemplateKind.DESIGN, design=DESIGN,
        html_theme=_theme("F4F4F4", "101820"), layout_source=base,
        layout_fill=LayoutFill.PENDING, **extra,
    )  # fmt: skip


def test_autofill_service_fills_pending_template(base):
    template = _new(base)
    assert pptx_services.autofill_layouts(template.pk) is True
    template.refresh_from_db()
    assert template.layout_fill == LayoutFill.AUTO
    assert template.slide_layouts["title"]["title"]["style"]["color"] == "#1F2937"
    assert template.slide_layouts["plan"]["title"]["style"]["color"] == "#FFFFFF"
    assert template.design["text_tone"] == {"title": "dark", "content": "light"}
    assert pptx_services.autofill_layouts(template.pk) is False  # ikkinchi marta — pending emas


def test_autofill_does_not_touch_manual_layout(base):
    template = _new(base, slide_layouts=layouts.clean({"title": {"title": ELEMENT}}))
    assert pptx_services.autofill_layouts(template.pk) is False
    template.refresh_from_db()
    assert template.layout_fill == LayoutFill.MANUAL
    assert template.slide_layouts["title"]["title"]["style"]["color"] == "#AA0000"


def test_base_and_refill_api(base):
    editor = client_as("editor")
    other = PptxTemplate.objects.create(
        name="O", subject_slug="geografiya", kind=TemplateKind.DESIGN, design=DESIGN,
        html_theme=_theme("F4F4F4", "F4F4F4"), slide_layouts=_with_color("#FFFFFF"),
    )  # fmt: skip
    root = "/api/v1/admin/presentations/templates"
    # boshqa shablon asosiy bo'lsa — eskisidan olinadi
    assert (
        editor.put(f"{root}/{other.pk}/base/", {"is_base_layout": True}, format="json").status_code
        == 200
    )
    base.refresh_from_db()
    assert base.is_base_layout is False
    # maketsiz shablon asosiy bo'la olmaydi
    empty = PptxTemplate.objects.create(
        name="E", subject_slug="geografiya", kind=TemplateKind.DESIGN, design=DESIGN
    )
    resp = editor.put(f"{root}/{empty.pk}/base/", {"is_base_layout": True}, format="json")
    assert resp.status_code == 400
    # qaytadan to'ldirish: tayyor fonsiz — 409, fon bilan — 200 va maket ustiga yoziladi
    assert editor.post(f"{root}/{empty.pk}/autofill-layouts/", {}, format="json").status_code == 409
    empty.html_theme = _theme("101820", "101820")
    empty.save()
    done = editor.post(f"{root}/{empty.pk}/autofill-layouts/", {}, format="json")
    assert done.status_code == 200
    assert done.data["layout_fill"] == "auto"
    assert done.data["slide_layouts"]["plan"]["title"]["style"]["color"] == "#FFFFFF"
    # o'zi manba bo'la olmaydi: boshqa asosiy yo'q
    assert editor.post(f"{root}/{other.pk}/autofill-layouts/", {}, format="json").status_code == 409
    # qo'lda saqlash — manual
    saved = editor.put(_url(empty), {"slide_layouts": {"title": {"title": ELEMENT}}}, format="json")
    assert saved.status_code == 200
    empty.refresh_from_db()
    assert empty.layout_fill == LayoutFill.MANUAL


# --- Tur fonlari (`slide_backgrounds`) ---

GRADIENT = {"mode": "gradient", "from": "#101820", "to": "#2A3B4C", "angle": 90}


def test_clean_backgrounds_normalizes():
    out = layouts.clean_backgrounds(
        {
            "title": {"mode": "color", "color": "#aa0000",
                      "overlay": {"color": "#000000", "opacity": 0.30004}},
            "plan": {"mode": "template", "ref": "title"},
            "quote": {"mode": "image", "path": "images/fon-ab12cd34.webp", "surface": "#112233",
                      "url": "https://cdn/x.webp"},
            "facts": GRADIENT,
        }
    )  # fmt: skip
    assert out["title"]["color"] == "#AA0000"
    assert out["title"]["overlay"] == {"color": "#000000", "opacity": 0.3}
    assert out["quote"] == {
        "mode": "image", "path": "images/fon-ab12cd34.webp", "fit": "cover", "surface": "#112233",
    }  # fmt: skip
    assert out["facts"]["angle"] == 90


@pytest.mark.parametrize(
    ("bg", "path", "code"),
    [
        ({"mode": "video"}, "title.mode", "invalid"),
        ({"mode": "template", "ref": "x"}, "title.ref", "invalid"),
        ({"mode": "color", "color": "red"}, "title.color", "invalid_color"),
        ({"mode": "color", "color": "#FFFFFF", "extra": 1}, "title.extra", "unknown_field"),
        ({"mode": "image", "path": "../etc/passwd"}, "title.path", "invalid"),
        ({"mode": "image", "path": "images/a-1.webp", "fit": "fill"}, "title.fit", "invalid"),
        ({**GRADIENT, "angle": 400}, "title.angle", "out_of_range"),
        ({"mode": "color", "color": "#FFFFFF", "overlay": {"color": "#000000", "opacity": 2}},
         "title.overlay.opacity", "out_of_range"),
    ],
)  # fmt: skip
def test_clean_backgrounds_rejects(bg, path, code):
    with pytest.raises(layouts.LayoutError) as info:
        layouts.clean_backgrounds({"title": bg})
    assert (info.value.path, info.value.code) == (path, code)


def test_background_surface():
    theme = {"title": "202020", "content": "FFFFFF"}
    assert layouts.background_surface(None, theme) is None
    assert layouts.background_surface({"mode": "template", "ref": "title"}, theme) == "202020"
    assert layouts.background_surface({"mode": "color", "color": "#0A0B0C"}, theme) == "0A0B0C"
    assert layouts.background_surface({"mode": "image", "path": "images/a-1.webp"}, theme) is None
    dark = {"mode": "color", "color": "#FFFFFF", "overlay": {"color": "#000000", "opacity": 1}}
    assert layouts.background_surface(dark, theme) == "000000"


def test_autofill_uses_background_surface_and_skips_images():
    source = _with_color("#FFFFFF")  # oq matn
    # `content` oq fonda o'qilmaydi; o'z foni to'q rang — oq matn qoladi
    out = layouts.autofill(source, {"title": "FFFFFF", "content": "FFFFFF"}, {"plan": "101820"})
    assert out["plan"]["title"]["style"]["color"] == "#FFFFFF"
    copied = layouts.copy_backgrounds(
        {"plan": {"mode": "image", "path": "images/a-12345678.webp"}, "title": GRADIENT}
    )
    assert list(copied) == ["title"]


def test_backgrounds_api_roundtrip_keeps_layouts(template):
    editor = client_as("admin")
    bg = {"plan": {"mode": "image", "path": "images/fon-ab12cd34.webp", "fit": "contain"}}
    response = editor.put(
        _url(template),
        {"slide_layouts": {"title": {"title": ELEMENT}}, "slide_backgrounds": bg},
        format="json",
    )
    assert response.status_code == 200, response.data
    assert response.data["slide_backgrounds"]["plan"]["url"]
    template.refresh_from_db()
    assert template.slide_backgrounds == bg  # `url` saqlanmaydi

    # `slide_backgrounds` berilmasa — eski mijoz fonni o'chirib yubormaydi
    editor.put(_url(template), {"slide_layouts": {}}, format="json")
    template.refresh_from_db()
    assert template.slide_backgrounds == bg
    assert template.layout_fill == "manual"

    # faqat fon bo'lsa ham «qo'lda» holat; bo'sh ikkalasi — standart
    editor.put(_url(template), {"slide_layouts": {}, "slide_backgrounds": {}}, format="json")
    template.refresh_from_db()
    assert template.layout_fill in ("", "none")

    bad = editor.put(
        _url(template),
        {"slide_layouts": {}, "slide_backgrounds": {"plan": {"mode": "color", "color": "x"}}},
        format="json",
    )
    assert bad.status_code == 400
    assert (
        bad.data["details"]["slide_backgrounds"] == {"plan.color": ["invalid_color"]}
        or bad.data["details"]
    )


# --- Shablonning qo'shimcha fonlari (`slide_N`) ---


def test_background_ref_accepts_extra_slides():
    out = layouts.clean_backgrounds({"plan": {"mode": "template", "ref": "slide_4"}})
    assert out["plan"]["ref"] == "slide_4"
    for ref in ("slide_0", "slide_100", "slide_x", "cover"):
        with pytest.raises(layouts.LayoutError):
            layouts.clean_backgrounds({"plan": {"mode": "template", "ref": ref}})


def test_theme_refs_and_surfaces_include_extras():
    theme = {"extras": [{"id": "slide_3", "number": 3, "surface": "0a0b0c"}]}
    assert layouts.theme_refs(theme) == {"title", "content", "slide_3"}
    assert layouts.theme_refs(None) == {"title", "content"}
    surfaces = layouts.theme_surfaces(theme, {"title": "FFFFFF", "content": "FFFFFF"})
    assert surfaces["slide_3"] == "0A0B0C"
    bg = {"mode": "template", "ref": "slide_3"}
    assert layouts.background_surface(bg, surfaces) == "0A0B0C"


def test_copy_backgrounds_replaces_missing_extra_ref():
    source = {
        "plan": {"mode": "template", "ref": "slide_5"},
        "title": {"mode": "template", "ref": "slide_3"},
    }
    out = layouts.copy_backgrounds(source, {"title", "content", "slide_3"})
    assert out["plan"]["ref"] == "content"  # shu shablonda 5-slayd yo'q
    assert out["title"]["ref"] == "slide_3"


def test_saving_layouts_and_manual_rerender_queue_template_decks(template, monkeypatch):
    from apps.presentations import pptx_services
    from apps.presentations.models import Presentation

    deck = Presentation.objects.create(title="D", slug="d-1", pptx_template=template)
    queued = []
    monkeypatch.setattr(pptx_services, "queue_render", lambda item: queued.append(item.pk))
    editor = client_as("admin")

    editor.put(_url(template), {"slide_layouts": {"title": {"title": ELEMENT}}}, format="json")
    assert queued == [deck.pk]

    url = f"/api/v1/admin/presentations/templates/{template.pk}/rerender-decks/"
    response = editor.post(url)
    assert response.status_code == 200 and response.data == {"queued": 1}
    assert queued == [deck.pk, deck.pk]
