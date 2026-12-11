"""PPTX shablonlar: yuklash/o'chirish va taqdimotni tayyorlash (`.pptx` + PDF).

Oqim: taqdimot saqlanadi → `queue_render` (holat `queued`, yangi token) → tranzaksiya tugagach
`render` (`processing` → `ready` | `failed`): standart holatda shu jarayondagi fon oqimida (worker
yo'q; javob darrov `queued` bilan qaytadi — LibreOffice uzoq ishlaydi, so'rov kutib qolmasin),
`PPTX_RENDER_ASYNC=True` da Celery `tasks.render_pptx_deck` orqali.
Natija faqat token mos bo'lsa yoziladi (orada yana saqlangan bo'lsa eski natija tashlanadi);
eski fayllar tranzaksiyadan keyin o'chadi.
"""

import functools
import io
import threading
import uuid
from datetime import timedelta

import pypdfium2 as pdfium
import structlog
from django.conf import settings
from django.core.files.base import ContentFile
from django.db import close_old_connections, connection, transaction
from django.utils import timezone
from pydantic import ValidationError as PydanticError
from rest_framework.exceptions import APIException, ValidationError

from apps.content.models import Subject
from apps.content.storage import covers_storage

from . import pptx_convert
from .deck.render import render_design
from .deck.settings import DesignSettings
from .models import (
    DeckPreview,
    LayoutFill,
    PptxTemplate,
    Presentation,
    RenderStatus,
    TemplateKind,
)
from .pptx_render import RenderError, render_deck
from .pptx_rules import inspect_template
from .services import _drop_files

logger = structlog.get_logger(__name__)

COVER_WIDTH = 640


def _run_detached(fn, *args) -> None:
    """Tranzaksiyadan keyin `fn(*args)`: `PPTX_RENDER_IN_THREAD` da fon oqimida (javob kutmaydi),
    aks holda (testlar) shu yerda."""
    if not settings.PPTX_RENDER_IN_THREAD:
        fn(*args)
        return

    def run() -> None:
        close_old_connections()
        try:
            fn(*args)
        except Exception:  # noqa: BLE001 — oqimdagi xato faqat log
            logger.exception("pptx_background_failed", job=getattr(fn, "__name__", "?"))
        finally:
            connection.close()

    threading.Thread(target=run, daemon=True, name="pptx-render").start()


class TemplateInUse(APIException):
    status_code = 409
    default_code = "template_in_use"
    default_detail = "Shablon taqdimotlarda ishlatilmoqda."


def _read(key: str) -> bytes:
    with covers_storage().open(key, "rb") as handle:
        return handle.read()


def _image(key: str) -> bytes | None:
    """Slayd rasmi (`asset_id` — `admin/uploads/` kind=image `path`): yo'q yoki o'qilmasa None,
    chizishda o'rni matnga beriladi."""
    try:
        return _read(key)
    except Exception:  # noqa: BLE001 — fayl o'chirilgan/saqlash xatosi
        logger.warning("deck_image_missing", key=key)
        return None


# --- Shablonlar ---


NO_LAYOUT_SOURCE = "none"


class LayoutSourceError(APIException):
    status_code = 400
    default_code = "invalid_source"
    default_detail = "Maket manbasi yaroqsiz."


class BaseTemplateMissing(APIException):
    status_code = 409
    default_code = "base_missing"
    default_detail = "Asosiy maketli shablon belgilanmagan."


def _layout_source(source_id: str | None, exclude=None) -> PptxTemplate | None:
    """`None` — asosiy shablon (bo'lmasa yo'q); `none` — to'ldirmaslik; aks holda tanlangan
    shablon (dizayn turida, maketi sozlangan bo'lishi shart)."""
    if source_id == NO_LAYOUT_SOURCE:
        return None
    if source_id is None:
        query = PptxTemplate.objects.filter(is_base_layout=True)
    else:
        try:
            query = PptxTemplate.objects.filter(pk=uuid.UUID(str(source_id)))
        except ValueError as exc:
            raise LayoutSourceError() from exc
    source = query.exclude(pk=exclude).first() if exclude else query.first()
    if source is None and source_id is not None:
        raise LayoutSourceError()
    if source is not None and (source.kind != TemplateKind.DESIGN or not source.slide_layouts):
        if source_id is not None:
            raise LayoutSourceError()
        return None
    return source


def create_template(
    user, *, name: str, subject: str, upload, layout_from: str | None = None
) -> PptxTemplate:
    """`layout_from`: bo'sh — asosiy shablon maketi (bo'lsa), `none` — standart maket, aks holda
    shablon id'si. Maket fon tayyor bo'lgach to'ldiriladi (`autofill_layouts`)."""
    if not Subject.objects.filter(slug=subject).exists():
        raise ValidationError({"subject": ["not_found"]})
    data = upload.read()
    report = inspect_template(data)
    if report.errors:
        raise ValidationError({"file": report.errors})
    source = _layout_source(layout_from or None)
    template = PptxTemplate(
        id=uuid.uuid4(),
        name=name.strip(),
        subject_slug=subject,
        size=len(data),
        layouts=report.layouts,
        kind=report.kind,
        design=report.design,
        fonts=report.fonts,
        missing_fonts=report.missing_fonts,
        created_by=user,
        layout_source=source if report.kind == TemplateKind.DESIGN else None,
        layout_fill=(
            LayoutFill.PENDING if source and report.kind == TemplateKind.DESIGN else LayoutFill.NONE
        ),
    )
    template.file.save("template.pptx", ContentFile(data), save=False)
    template.save()
    queue_template_preview(template)
    return template


def merge_design(template: PptxTemplate, data: dict) -> dict:
    """Admin o'zgarishi (berilgan maydonlar) + joriy sozlama → tekshirilgan yangi `design`.
    Faqat `design` shablon (aks holda 400 `not_design_template`)."""
    if template.kind != TemplateKind.DESIGN:
        raise ValidationError({"design": ["not_design_template"]})
    merged = {**template.design, **data}
    if "colors" in data:  # berilmagan tur saqlanadi
        merged["colors"] = {**(template.design.get("colors") or {}), **data["colors"]}
    if "accent" in data and data["accent"] is None:  # qayta taxmin
        merged["accent"] = _guess_accent(template, merged)
    try:
        settings_ = DesignSettings.model_validate(merged)
    except PydanticError as exc:
        raise ValidationError({"design": sorted({_design_code(e) for e in exc.errors()})}) from exc
    count = settings_.slide_count
    for key in ("title_slide", "content_slide"):
        number = getattr(settings_, key)
        if settings_.mode == "slides" and number is not None and count and number > count:
            raise ValidationError({key: ["out_of_range"]})
    return settings_.model_dump()


def update_design(template: PptxTemplate, data: dict) -> PptxTemplate:
    """Admin sozlamasi (xavfsiz hudud, matn ohangi, ranglar, shriftlar, fon slaydlari).
    Fon o'zgarmasa HTML temasi shu yerda qayta hisoblanadi (LibreOffice'siz, darhol); aks holda
    fonda chiziladi. Shablondagi taqdimotlar qayta tayyorlanadi."""
    from .deck.html_theme import same_backgrounds

    before = template.design
    template.design = merge_design(template, data)
    fields = ["design", "updated_at"]
    restyled = same_backgrounds(before, template.design) and _restyle(template, template.design)
    if restyled:
        template.html_theme = restyled
        fields.append("html_theme")
    template.save(update_fields=fields)
    queue_template_preview(template, theme=not restyled)
    rerender_decks(template)
    return template


def rerender_decks(template: PptxTemplate) -> int:
    """Shablondagi hamma taqdimotni shablonning joriy holati (dizayn, slayd maketi, fonlar) bo'yicha
    qayta tayyorlashga qo'yadi: shablon yangilangach eski taqdimotlar ham to'g'rilanadi.
    Qaytaradi: navbatga qo'yilgan taqdimotlar soni."""
    count = 0
    for deck in template.decks.all():
        queue_render(deck)
        count += 1
    return count


class ThemeUnavailable(APIException):
    status_code = 409
    default_code = "theme_pending"
    default_detail = "Shablon temasi hali tayyor emas."


def preview_theme(template: PptxTemplate, data: dict) -> dict:
    """Saqlamasdan: shu o'zgarish bilan HTML temasi (fon rasmlari — joriy). Fon slaydini
    almashtirish bu yerda yo'q (u LibreOffice talab qiladi)."""
    design = merge_design(template, data)
    theme = _restyle(template, design)
    if theme is None:
        raise ThemeUnavailable()
    return theme


@functools.lru_cache(maxsize=6)
def _read_cached(key: str) -> bytes:
    """Shablon va fon fayllari o'zgarmaydi (kalit yangi faylga yangi) — ko'rik so'rovlari
    har safar saqlashdan o'qimasin."""
    return _read(key)


def _restyle(template: PptxTemplate, design: dict) -> dict | None:
    from .deck import html_theme

    theme = template.html_theme or {}
    if not all(isinstance(theme.get(kind), dict) and theme[kind].get("background")
               for kind in ("title", "content")):  # fmt: skip
        return None
    try:
        return html_theme.restyle(theme, _read_cached(template.file.name), design, _read_cached)
    except LookupError:  # fonlar boshqa sozlamadan — to'liq qayta chiziladi
        return None
    except Exception:  # noqa: BLE001 — chaqiruvchi to'liq qayta chizishga o'tadi
        logger.warning("template_restyle_failed", template=str(template.pk), exc_info=True)
        return None


def _guess_accent(template: PptxTemplate, design: dict) -> str | None:
    from pptx import Presentation as PptxFile

    from .deck.background import CONTENT, sources
    from .deck.settings import guess_accent

    prs = PptxFile(io.BytesIO(_read(template.file.name)))
    source = sources(prs, design)[CONTENT]
    return guess_accent(source, prs.slide_width * prs.slide_height).upper()


def _design_code(error: dict) -> str:
    message = str(error.get("msg", ""))
    if "safe_area_too_small" in message:
        return "safe_area_too_small"
    return "invalid"


def delete_template(template: PptxTemplate) -> None:
    if template.decks.exists():
        raise TemplateInUse()
    keys = (template.file.name, template.preview, *_theme_keys(template.html_theme))
    template.delete()
    _drop_files(*keys)


# --- Shablon rasmi (kartada) ---

# Eski (8 maketli) shablon uchun titul slayd; yangisiga — registry namunasi.
LEGACY_PREVIEW_SLIDE = {"type": "title", "title": "Mavzu nomi", "subtitle": "Fan, sinf"}


def queue_template_preview(template: PptxTemplate, theme: bool = True) -> None:
    """Kartadagi rasm va (`theme`) HTML temasini — fonlar, uslub — yangilaydi (tranzaksiyadan
    keyin)."""
    from .tasks import render_template_preview

    template_id = template.pk
    if settings.PPTX_RENDER_ASYNC:
        transaction.on_commit(lambda: render_template_preview.delay(str(template_id), theme))
    else:
        transaction.on_commit(lambda: _run_detached(refresh_template_assets, template_id, theme))


def refresh_template_assets(template_id, theme: bool = True) -> None:
    build_template_preview(template_id)
    if theme:
        build_template_theme(template_id)
    # Fon tayyor (yoki tayyorlab bo'lmadi — `design.text_tone` bilan): kutilayotgan maket to'ladi.
    autofill_layouts(template_id)


def autofill_layouts(template_id, source_id: str | None = None, *, force: bool = False) -> bool:
    """Asosiy (yoki tanlangan) shablon maketini nusxalab, matn ranglarini shu shablon fonining
    yorqinligiga moslaydi va `design.text_tone` ni fon bilan tenglaydi. Qaytaradi: to'ldirildimi.

    `force=False` (yuklashdan keyin): faqat `pending` va maket hali bo'sh bo'lsa (orada admin o'zi
    saqlagan bo'lsa tegilmaydi). `force=True` («Qaytadan to'ldirish»): mavjud maket ustiga yoziladi;
    manba berilmasa — asosiy shablon (`BaseTemplateMissing`), o'zi manba bo'la olmaydi."""
    from .deck import layouts as deck_layouts

    with transaction.atomic():
        row = PptxTemplate.objects.select_for_update().filter(pk=template_id).first()
        if row is None or row.kind != TemplateKind.DESIGN:
            return False
        if not force:
            if row.layout_fill != LayoutFill.PENDING:
                return False
            if row.slide_layouts:
                row.layout_fill = LayoutFill.MANUAL
                row.save(update_fields=["layout_fill"])
                return False
            source = row.layout_source
            if source is None or source.kind != TemplateKind.DESIGN or not source.slide_layouts:
                row.layout_fill = LayoutFill.NONE
                row.save(update_fields=["layout_fill"])
                return False
        else:
            source = _layout_source(source_id, exclude=row.pk)
            if source is None:
                raise BaseTemplateMissing()
        backgrounds = deck_layouts.surfaces(row.html_theme, row.design)
        # Fonlar: shablon foni, rang va gradient ko'chadi (o'z rasm — yo'q; shu shablonda yo'q
        # fon slaydi — turning odatiy foniga); matn ranglari har turning yangi fonidagi
        # yorqinlikka moslanadi.
        refs = deck_layouts.theme_refs(row.html_theme)
        row.slide_backgrounds = deck_layouts.copy_backgrounds(source.slide_backgrounds, refs)
        theme_surfaces = deck_layouts.theme_surfaces(row.html_theme, backgrounds)
        overrides = {
            slide_type: surface
            for slide_type, bg in row.slide_backgrounds.items()
            if (surface := deck_layouts.background_surface(bg, theme_surfaces))
        }
        row.slide_layouts = deck_layouts.autofill(source.slide_layouts, backgrounds, overrides)
        row.layout_source = source
        row.layout_fill = LayoutFill.AUTO
        row.save(
            update_fields=[
                "slide_layouts",
                "slide_backgrounds",
                "layout_source",
                "layout_fill",
                "updated_at",
            ]
        )
        wanted = deck_layouts.tones(backgrounds)
        if (row.design.get("text_tone") or {}) != wanted:
            update_design(row, {"text_tone": wanted})
    return True


def set_base_layout(template: PptxTemplate, value: bool) -> PptxTemplate:
    """Shablonni asosiy maket sifatida belgilaydi (boshqasidan olinadi) yoki belgini olib tashlaydi.
    Asosiy faqat sozlangan maketli `design` shablon bo'la oladi."""
    if value:
        if template.kind != TemplateKind.DESIGN:
            raise ValidationError({"is_base_layout": ["not_design_template"]})
        if not template.slide_layouts:
            raise ValidationError({"is_base_layout": ["layouts_empty"]})
        PptxTemplate.objects.filter(is_base_layout=True).exclude(pk=template.pk).update(
            is_base_layout=False
        )
    template.is_base_layout = value
    template.save(update_fields=["is_base_layout", "updated_at"])
    return template


def _theme_keys(theme: dict) -> list[str]:
    parts = [part for part in (theme or {}).values() if isinstance(part, dict)]
    parts += [extra for extra in (theme or {}).get("extras") or [] if isinstance(extra, dict)]
    return [part["background"] for part in parts if part.get("background")]


def build_template_theme(template_id) -> bool:
    """HTML renderer temasi: fon rasmlari (1920 × 1080 WebP) va uslub. Faqat `design` shablon;
    xato bo'lsa (masalan, LibreOffice yo'q) eski tema qoladi. Qaytaradi: yangilandimi."""
    from .deck import html_theme

    template = PptxTemplate.objects.filter(pk=template_id).first()
    if template is None or template.kind != TemplateKind.DESIGN:
        return False
    design = template.design
    try:
        result = html_theme.build(_read(template.file.name), design, pptx_convert.to_pdf)
    except Exception:  # noqa: BLE001 — tema ixtiyoriy, PPTX oqimi ishlayveradi
        logger.warning("template_theme_failed", template=str(template_id), exc_info=True)
        return False
    theme = dict(result.theme)
    new_keys = []
    extras = {extra["id"]: dict(extra) for extra in theme.get("extras") or []}
    for kind, data in result.images.items():
        key = covers_storage().save(
            f"deck-templates/{template_id}/bg-{kind}-{uuid.uuid4().hex}.webp", ContentFile(data)
        )
        new_keys.append(key)
        if kind in extras:
            extras[kind]["background"] = key
        else:
            theme[kind] = {**theme[kind], "background": key}
    if extras:
        theme["extras"] = list(extras.values())
    with transaction.atomic():
        row = PptxTemplate.objects.select_for_update().filter(pk=template_id).first()
        if row is None or row.design != design:  # o'chirilgan yoki orada sozlama o'zgargan
            _drop_files(*new_keys)
            return False
        old, row.html_theme = _theme_keys(row.html_theme), theme
        row.save(update_fields=["html_theme"])
        _drop_files(*old)
    return True


def _template_first_page(data: bytes) -> bytes:
    """Shablon faylining o'zidagi 1-slayd (1-bet) → WebP. Slaydi yo'q shablonda xato beradi."""
    return _cover(pptx_convert.to_pdf(data))


def build_template_preview(template_id) -> bool:
    """Kartadagi rasm — shablon faylining 1-slaydi (1-bet). Slaydi yo'q bo'lsa (faqat maketlar)
    — namuna titul slayd chiziladi. Xato bo'lsa (masalan, LibreOffice yo'q) rasm o'zgarmaydi,
    karta belgicha bilan qoladi. Qaytaradi: rasm yangilandimi."""
    from .deck.registry import REGISTRY

    template = PptxTemplate.objects.filter(pk=template_id).first()
    if template is None:
        return False
    try:
        data = _read(template.file.name)
        try:
            image = _template_first_page(data)
        except Exception:  # noqa: BLE001 — slaydsiz shablon: namuna slayd
            if template.kind == TemplateKind.DESIGN:
                slide = REGISTRY["title"].sample
                pptx = render_design(data, [slide], template.design, slide.get("title", "")).data
            else:
                pptx = render_deck(data, [LEGACY_PREVIEW_SLIDE])
            image = _cover(pptx_convert.to_pdf(pptx))
    except Exception:  # noqa: BLE001 — rasm ixtiyoriy, shablon ishlayveradi
        logger.warning("template_preview_failed", template=str(template_id), exc_info=True)
        return False
    key = covers_storage().save(
        f"deck-templates/{template_id}/preview-{uuid.uuid4().hex}.webp", ContentFile(image)
    )
    with transaction.atomic():
        row = PptxTemplate.objects.select_for_update().filter(pk=template_id).first()
        if row is None:
            _drop_files(key)
            return False
        old, row.preview = row.preview, key
        row.save(update_fields=["preview"])
        _drop_files(old)
    return True


# --- Taqdimot ---


def queue_render(deck: Presentation) -> None:
    """Taqdimotni qayta tayyorlashga qo'yadi; saqlash tranzaksiyasi tugagach tayyorlanadi.

    Standart holatda — fon oqimida (javob `queued` bilan darrov qaytadi, admin ro'yxati holatni
    so'rab turadi), `PPTX_RENDER_ASYNC=True` da — Celery worker'da.
    """
    from .tasks import render_pptx_deck

    token = uuid.uuid4().hex
    deck.render_status, deck.render_error, deck.render_token = RenderStatus.QUEUED, "", token
    deck.save(update_fields=["render_status", "render_error", "render_token", "updated_at"])
    if settings.PPTX_RENDER_ASYNC:
        transaction.on_commit(lambda: render_pptx_deck.delay(str(deck.pk), token))
    else:
        transaction.on_commit(lambda: _run_detached(render, deck.pk, token))


def _cover(pdf: bytes) -> bytes:
    document = pdfium.PdfDocument(pdf)
    try:
        page = document[0]
        image = page.render(scale=COVER_WIDTH / page.get_width()).to_pil().convert("RGB")
    finally:
        document.close()
    out = io.BytesIO()
    image.save(out, "WEBP", quality=82)
    return out.getvalue()


def _page_count(pdf: bytes) -> int:
    document = pdfium.PdfDocument(pdf)
    try:
        return len(document)
    finally:
        document.close()


def _store(deck_id, suffix: str, data: bytes) -> str:
    return covers_storage().save(
        f"presentations/{deck_id}/{uuid.uuid4().hex}.{suffix}", ContentFile(data)
    )


def _claim(deck_id, token: str) -> Presentation | None:
    with transaction.atomic():
        deck = (
            Presentation.objects.select_for_update(of=("self",))
            .filter(pk=deck_id, render_token=token)
            .select_related("pptx_template")
            .first()
        )
        if deck is None or deck.pptx_template is None:
            return None
        deck.render_status = RenderStatus.PROCESSING
        deck.save(update_fields=["render_status"])
        return deck


def build_pptx(
    template: PptxTemplate,
    slides: list[dict],
    topic: str,
    warnings: list | None = None,
    grade: int | None = None,
) -> bytes:
    """Shablon turiga qarab: `design` — kod chizadi (`deck/`), `legacy` — maket joylari.
    `warnings` berilsa, sig'magan matnlar unga yoziladi (`{slide, text}`). `grade` — yakuniy
    slayd izohi uchun sinf (taqdimot sinfi; ko'rikda yo'q)."""
    data = _read(template.file.name)
    if template.kind == TemplateKind.DESIGN:
        from .deck import layouts as deck_layouts

        # Matn toni haqiqiy fon yorqinligidan: eskirgan `text_tone` och fonda oq matn bermasin.
        tone = deck_layouts.tones(deck_layouts.surfaces(template.html_theme, template.design))
        result = render_design(
            data,
            slides,
            {**template.design, "text_tone": tone},
            topic,
            images=_image,
            ending=True,
            grade=grade,
            layouts=template.slide_layouts or {},
        )
        if result.overflows:
            logger.warning("deck_text_overflow", count=len(result.overflows))
        if warnings is not None:
            warnings += [{"slide": item.slide, "text": item.text} for item in result.overflows]
        return result.data
    return render_deck(data, slides, topic)


def render(deck_id, token: str) -> None:
    """`.pptx` yasaydi, PDF'ga aylantiradi, muqova chizadi va biriktiradi (so'rov yoki task)."""
    deck = _claim(deck_id, token)
    if deck is None:
        return
    new_keys: list[str] = []
    pptx_key = pdf_key = cover_key = ""
    pdf_size = pages = 0
    error = ""
    try:
        pptx = build_pptx(deck.pptx_template, deck.slides, deck.topic, grade=deck.grade)
        pptx_key = _store(deck.pk, "pptx", pptx)
        new_keys.append(pptx_key)
        pdf = pptx_convert.to_pdf(pptx)
        pages = _page_count(pdf)
        pdf_key = _store(deck.pk, "pdf", pdf)
        cover_key = _store(deck.pk, "webp", _cover(pdf))
        new_keys += [pdf_key, cover_key]
        pdf_size = len(pdf)
    except (RenderError, pptx_convert.ConvertError) as exc:
        error = exc.code
    except Exception:  # noqa: BLE001 — har qanday kutilmagan xato holatda ko'rinsin
        logger.exception("pptx_render_failed", deck=str(deck.pk))
        error = "render_failed"

    with transaction.atomic():
        row = Presentation.objects.select_for_update().filter(pk=deck.pk).first()
        if row is None or row.render_token != token:
            _drop_files(*new_keys)  # eskirgan natija
            return
        stale: list[str] = []
        if pptx_key:
            stale.append(row.pptx_file)
            row.pptx_file, row.pptx_size = pptx_key, len(pptx)
        if pdf_key:
            stale += [row.pdf_file.name if row.pdf_file else "", row.page_cover]
            row.pdf_file.name, row.pdf_size, row.page_count = pdf_key, pdf_size, pages
            row.page_cover = cover_key
        row.render_status = RenderStatus.FAILED if error else RenderStatus.READY
        row.render_error = error
        row.save()
        _drop_files(*stale)


# --- Saqlashdan oldin ko'rish (`DeckPreview`) ---

PREVIEW_TTL = timedelta(days=1)


def purge_previews() -> None:
    """1 kundan eski ko'rinishlar va ularning fayllari."""
    old = list(DeckPreview.objects.filter(created_at__lt=timezone.now() - PREVIEW_TTL))
    keys = [key for preview in old for key in (preview.pptx_file, preview.pdf_file)]
    DeckPreview.objects.filter(pk__in=[preview.pk for preview in old]).delete()
    _drop_files(*keys)


def create_preview(user, template: PptxTemplate, slides: list[dict], topic: str) -> DeckPreview:
    from .tasks import render_deck_preview

    purge_previews()
    preview = DeckPreview.objects.create(
        created_by=user, template=template, slides=slides, topic=topic[:200]
    )
    if settings.PPTX_RENDER_ASYNC:
        transaction.on_commit(lambda: render_deck_preview.delay(str(preview.pk)))
    else:
        transaction.on_commit(lambda: _run_detached(render_preview, preview.pk))
    return preview


def render_preview(preview_id) -> None:
    preview = DeckPreview.objects.select_related("template").filter(pk=preview_id).first()
    if preview is None or preview.render_status != RenderStatus.QUEUED:
        return
    DeckPreview.objects.filter(pk=preview.pk).update(render_status=RenderStatus.PROCESSING)
    error = ""
    fields: dict = {}
    try:
        if preview.template is None:
            raise RenderError("invalid_template")
        fields["warnings"] = []
        pptx = build_pptx(preview.template, preview.slides, preview.topic, fields["warnings"])
        fields["pptx_file"] = covers_storage().save(
            f"deck-previews/{preview.pk}/{uuid.uuid4().hex}.pptx", ContentFile(pptx)
        )
        pdf = pptx_convert.to_pdf(pptx)
        fields["page_count"] = _page_count(pdf)
        fields["pdf_file"] = covers_storage().save(
            f"deck-previews/{preview.pk}/{uuid.uuid4().hex}.pdf", ContentFile(pdf)
        )
    except (RenderError, pptx_convert.ConvertError) as exc:
        error = exc.code
    except Exception:  # noqa: BLE001
        logger.exception("deck_preview_failed", preview=str(preview.pk))
        error = "render_failed"
    DeckPreview.objects.filter(pk=preview.pk).update(
        render_status=RenderStatus.FAILED if error else RenderStatus.READY,
        render_error=error,
        **fields,
    )
