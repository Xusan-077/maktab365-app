"""Taqdimotlar API'sining yagona serializer'lari (`/presentations/…`, `/admin/presentations/…`).

Barcha manbalar (`template`, `json` — PPTX shablon, `pdf`, `html`) bitta `Presentation` modelida;
`subject` — doim fan slug'i (`content.Subject`), tema kaliti — `theme` (hisoblangan),
`base_theme` va `theme_override` (admin)."""

from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from apps.content.serializers import LocalizedField

from .deck.settings import DesignSettings
from .models import (
    PptxTemplate,
    Presentation,
    PresentationProgress,
    RenderStatus,
    Source,
    Status,
    TemplateKind,
    ThemeChoices,
)
from .pptx_rules import FONT_CHOICES, LAYOUT_RULES
from .schemas import INTERACTIVE_TYPES, PresentationSlides
from .services import subject_titles
from .storage import file_url


@extend_schema_field(PresentationSlides)
class SlidesField(serializers.JSONField):
    """Kod shablonli (`template`) slaydlar; tekshiruv `rules.validate_slides` da."""


ANY_SLIDES_SCHEMA = {
    "type": "array",
    "items": {
        "type": "object",
        "properties": {"type": {"type": "string"}},
        "required": ["type"],
        "additionalProperties": True,
    },
}


@extend_schema_field(ANY_SLIDES_SCHEMA)
class DeckSlidesField(serializers.JSONField):
    """PPTX shablonli (`json`) slaydlar: eski 8 type (`deck_rules`) yoki yangi registry type'lari
    (`deck/registry.py`) — shablon turiga qarab; tekshiruv `authoring.validate_for` da."""


# --- Yordamchilar ---


def cover_url(obj: Presentation) -> str | None:
    """Admin yuklagan muqova, bo'lmasa 1-sahifadan (PDF yoki PPTX'dan tayyorlangan PDF)."""
    return file_url(obj.cover_image or obj.page_cover)


def pdf_url(obj: Presentation) -> str | None:
    """PDF manba yoki PPTX shablondan tayyorlangan PDF."""
    rendered = obj.source == Source.JSON and obj.pptx_template_id
    if not (obj.source == Source.PDF or rendered) or not obj.pdf_file:
        return None
    return obj.pdf_file.url


class PresentationBookSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    slug = serializers.CharField()
    grade = serializers.IntegerField()
    title = serializers.JSONField()


class PresentationCatalogSubjectSerializer(serializers.Serializer):
    slug = serializers.CharField()
    title = serializers.JSONField()


class PresentationCatalogBookSerializer(PresentationBookSerializer):
    subject = PresentationCatalogSubjectSerializer(allow_null=True)


class PresentationChapterSerializer(serializers.Serializer):
    """Taqdimot bog'langan darslik mavzusi (mundarija bo'limi) va uning kitobi."""

    id = serializers.UUIDField()
    title = serializers.CharField()
    book_id = serializers.UUIDField()
    book_title = serializers.JSONField(help_text="LocalizedText")
    grade = serializers.IntegerField()


class _BaseSerializer(serializers.ModelSerializer):
    """Umumiy maydonlar: mavzu, darslik (bo'lsa), fan, tema, muqova."""

    chapter_id = serializers.UUIDField(read_only=True, allow_null=True)
    chapter_title = serializers.SerializerMethodField()
    subject = serializers.CharField(
        source="subject_slug", read_only=True, help_text="Fan slug'i (`content.Subject`)"
    )
    subject_title = serializers.SerializerMethodField(help_text="Fan nomi (LocalizedText)")
    theme = serializers.ChoiceField(
        choices=ThemeChoices.choices, read_only=True, help_text="Tema: `theme_override` yoki asosiy"
    )
    pptx_template = serializers.UUIDField(
        source="pptx_template_id",
        read_only=True,
        allow_null=True,
        help_text="PPTX shablon (`json` manba; sayt tayyorlangan PDF'ni ko'rsatadi)",
    )
    slide_count = serializers.IntegerField(read_only=True)
    cover_url = serializers.SerializerMethodField(
        help_text="Muqova: admin yuklagan rasm yoki 1-sahifa; bo'lmasa karta fan temasida chiziladi"
    )

    def get_chapter_title(self, obj: Presentation) -> str | None:
        return obj.chapter.title if obj.chapter_id else None

    @extend_schema_field(serializers.JSONField(allow_null=True))
    def get_subject_title(self, obj: Presentation) -> dict | None:
        titles = self.context.get("subject_titles")
        if titles is None:
            if obj.chapter_id and obj.chapter.book.subject.slug == obj.subject_slug:
                return obj.chapter.book.subject.title
            titles = subject_titles([obj.subject_slug])
        return titles.get(obj.subject_slug)

    def get_cover_url(self, obj: Presentation) -> str | None:
        return cover_url(obj)


# --- Ochiq ---


class PresentationCardSerializer(_BaseSerializer):
    """Katalog kartasi: slaydlarsiz yig'ma. Darslikka bog'lanmagan taqdimotda `book` — `null`."""

    book = serializers.SerializerMethodField()
    summary = serializers.SerializerMethodField()
    slide_types = serializers.SerializerMethodField()
    interactive_count = serializers.SerializerMethodField()
    quiz_questions = serializers.SerializerMethodField()

    class Meta:
        model = Presentation
        fields = (
            "id",
            "title",
            "topic",
            "chapter_id",
            "chapter_title",
            "book",
            "subject",
            "subject_title",
            "theme",
            "grade",
            "source",
            "pptx_template",
            "slide_count",
            "summary",
            "slide_types",
            "interactive_count",
            "quiz_questions",
            "cover_url",
            "updated_at",
        )
        read_only_fields = fields

    @extend_schema_field(PresentationCatalogBookSerializer(allow_null=True))
    def get_book(self, obj: Presentation) -> dict | None:
        if not obj.chapter_id:
            return None
        book = obj.chapter.book
        subject = book.subject
        return {
            "id": book.pk,
            "slug": book.slug,
            "grade": book.grade,
            "title": book.title,
            "subject": {"slug": subject.slug, "title": subject.title} if subject else None,
        }

    def _slides(self, obj: Presentation) -> list[dict]:
        return obj.slides if obj.source == Source.TEMPLATE else []

    def get_summary(self, obj: Presentation) -> str:
        """Sarlavha slaydining kirish matni (`**qalin**`, `$…$` bilan — klient tozalaydi)."""
        slides = self._slides(obj)
        first = slides[0] if slides else {}
        return str(first.get("intro", "")) if first.get("type") == "title" else ""

    def get_slide_types(self, obj: Presentation) -> list[str]:
        """Takrorlanmas turlar, slaydlardagi tartibda (faqat `template` manba)."""
        return list(dict.fromkeys(str(slide.get("type", "")) for slide in self._slides(obj)))

    def get_interactive_count(self, obj: Presentation) -> int:
        return sum(1 for slide in self._slides(obj) if slide.get("type") in INTERACTIVE_TYPES)

    def get_quiz_questions(self, obj: Presentation) -> int:
        return sum(
            len(slide.get("questions", []))
            for slide in self._slides(obj)
            if slide.get("type") == "quiz"
        )


class PresentationSerializer(_BaseSerializer):
    """Ochiq taqdimot (o'quvchi ham ko'radi): `GET presentations/{id}/` va mavzu pleeri."""

    book = serializers.SerializerMethodField()
    slides = serializers.SerializerMethodField()
    pdf_url = serializers.SerializerMethodField(
        help_text="PDF manba yoki PPTX shablondan tayyorlangan PDF — pleer uni pdf.js bilan "
        "sahifama-sahifa chizadi; sahifalar soni `slide_count` da"
    )
    pptx_url = serializers.SerializerMethodField(help_text="PPTX shablonli: tayyor `.pptx` fayl")
    html_url = serializers.SerializerMethodField(
        help_text="HTML manba: o'z-o'zidan ishlaydigan taqdimot fayli (`?embed=1` bilan ochiladi)"
    )

    class Meta:
        model = Presentation
        fields = (
            "id",
            "slug",
            "title",
            "topic",
            "chapter_id",
            "chapter_title",
            "book",
            "subject",
            "subject_title",
            "theme",
            "grade",
            "source",
            "status",
            "pptx_template",
            "slides",
            "slide_count",
            "pdf_url",
            "pptx_url",
            "html_url",
            "cover_url",
            "published_at",
            "updated_at",
        )
        read_only_fields = fields

    @extend_schema_field(PresentationBookSerializer(allow_null=True))
    def get_book(self, obj: Presentation) -> dict | None:
        if not obj.chapter_id:
            return None
        book = obj.chapter.book
        return {"id": book.pk, "slug": book.slug, "grade": book.grade, "title": book.title}

    @extend_schema_field(PresentationSlides)
    def get_slides(self, obj: Presentation) -> list:
        """Kod shablonli slaydlar; boshqa manbalarda — bo'sh (ular fayl/PDF orqali ko'rinadi)."""
        return obj.slides if obj.source == Source.TEMPLATE else []

    def get_pdf_url(self, obj: Presentation) -> str | None:
        return pdf_url(obj)

    def get_pptx_url(self, obj: Presentation) -> str | None:
        return file_url(obj.pptx_file)

    def get_html_url(self, obj: Presentation) -> str | None:
        return file_url(obj.html_file) if obj.source == Source.HTML else None


class PresentationFacetGradeSerializer(serializers.Serializer):
    grade = serializers.IntegerField()
    count = serializers.IntegerField()


class PresentationFacetSubjectSerializer(serializers.Serializer):
    slug = serializers.CharField()
    title = serializers.JSONField()
    count = serializers.IntegerField()


class PresentationFacetsSerializer(serializers.Serializer):
    total = serializers.IntegerField()
    grades = PresentationFacetGradeSerializer(many=True)
    subjects = PresentationFacetSubjectSerializer(many=True)


# --- Admin ---


class PresentationAdminSerializer(PresentationSerializer):
    base_theme = serializers.ChoiceField(
        source="subject",
        choices=ThemeChoices.choices,
        read_only=True,
        help_text="Asosiy tema kaliti (fandan); `theme_override` bo'lsa u ustun",
    )
    theme_override = serializers.CharField(read_only=True)
    chapter = serializers.SerializerMethodField(
        help_text="Darslik mavzusi (sinf → darslik → mundarija bo'limi); bog'lanmagan — `null`"
    )
    deck_slides = serializers.SerializerMethodField(
        help_text="PPTX shablonli (`json`) taqdimot slaydlari; boshqa manbalarda `null`"
    )
    custom_cover = serializers.SerializerMethodField(
        help_text="Muqova admin yuklagan rasmmi (`false` — 1-sahifa muqovasi yoki yo'q)"
    )
    page_cover = serializers.SerializerMethodField(
        help_text="1-sahifadan avtomatik muqova bormi (`false` — admin sahifasi uni brauzerda "
        "chizib `page-cover/` ga yuklaydi)"
    )
    html_size = serializers.IntegerField(read_only=True)
    pdf_size = serializers.IntegerField(read_only=True)
    render_status = serializers.ChoiceField(choices=RenderStatus.choices, read_only=True)
    render_error = serializers.CharField(read_only=True)

    class Meta(PresentationSerializer.Meta):
        fields = (
            *PresentationSerializer.Meta.fields,
            "base_theme",
            "theme_override",
            "chapter",
            "deck_slides",
            "custom_cover",
            "page_cover",
            "html_size",
            "pdf_size",
            "render_status",
            "render_error",
            "created_at",
        )
        read_only_fields = fields

    @extend_schema_field(PresentationChapterSerializer(allow_null=True))
    def get_chapter(self, obj: Presentation) -> dict | None:
        if not obj.chapter_id:
            return None
        chapter = obj.chapter
        book = chapter.book
        return {
            "id": chapter.pk,
            "title": chapter.title,
            "book_id": book.pk,
            "book_title": book.title,
            "grade": book.grade,
        }

    @extend_schema_field(DeckSlidesField(allow_null=True))
    def get_deck_slides(self, obj: Presentation) -> list | None:
        return obj.slides if obj.source == Source.JSON else None

    def get_custom_cover(self, obj: Presentation) -> bool:
        return bool(obj.cover_image)

    def get_page_cover(self, obj: Presentation) -> bool:
        return bool(obj.page_cover)


class CoverUploadSerializer(serializers.Serializer):
    cover = serializers.ImageField(help_text="Muqova (JPEG/PNG/WebP), katalog kartasida")


CHAPTER_HELP = (
    "Darslik mavzusi (mundarija bo'limi) id'si: fan, sinf va mavzu nomi kitobdan olinadi. "
    "Bitta mavzuga bitta taqdimot (409 `presentation_exists`)"
)


class PresentationCreateSerializer(serializers.Serializer):
    """Har qanday manba. `template`/`html` — darslik mavzusi (`chapter_id`) majburiy, qoralama
    bo'lib yaratiladi. `json`/`pdf` — `chapter_id` yoki `subject`+`grade`+`topic`; darhol nashr
    qilinadi (PDF fayl yuklangach, JSON PDF'i tayyor bo'lgach saytda ko'rinadi)."""

    source = serializers.ChoiceField(choices=Source.choices, default=Source.TEMPLATE)
    chapter_id = serializers.UUIDField(required=False, help_text=CHAPTER_HELP)
    title = serializers.CharField(max_length=200, required=False)
    topic = serializers.CharField(max_length=200, required=False)
    subject = serializers.SlugField(
        max_length=80, required=False, help_text="Fan slug'i (`content.Subject`); `chapter_id` siz"
    )
    grade = serializers.IntegerField(min_value=1, max_value=11, required=False)
    base_theme = serializers.ChoiceField(choices=ThemeChoices.choices, required=False)
    theme_override = serializers.ChoiceField(
        choices=ThemeChoices.choices, required=False, allow_blank=True
    )
    slides = SlidesField(required=False, help_text="`template` manba: slaydlar (qoralama)")
    pptx_template = serializers.UUIDField(
        required=False, help_text="PPTX shablon id'si (`json` manba uchun majburiy)"
    )
    deck = serializers.JSONField(
        required=False, help_text="`json` manba: `{subject, grade, topic, slides: [...]}`"
    )

    def validate(self, attrs):
        errors: dict[str, list[str]] = {}
        source = attrs["source"]
        if source in (Source.TEMPLATE, Source.HTML):
            if not attrs.get("chapter_id"):
                errors["chapter_id"] = ["required"]
        elif not attrs.get("chapter_id"):
            if not (attrs.get("topic") or attrs.get("title")):
                errors["topic"] = ["required"]
            for field in ("subject", "grade"):
                if attrs.get(field) in (None, ""):
                    errors[field] = ["required"]
        if source == Source.JSON:
            if not attrs.get("pptx_template"):
                errors["pptx_template"] = ["required"]
            if "deck" not in attrs:
                errors["deck"] = ["required"]
        if errors:
            raise serializers.ValidationError(errors)
        return attrs


class PresentationUpdateSerializer(serializers.Serializer):
    chapter_id = serializers.UUIDField(required=False, help_text=CHAPTER_HELP)
    title = serializers.CharField(max_length=200, required=False)
    topic = serializers.CharField(max_length=200, required=False)
    subject = serializers.SlugField(max_length=80, required=False, help_text="Fan slug'i")
    grade = serializers.IntegerField(min_value=1, max_value=11, required=False)
    base_theme = serializers.ChoiceField(choices=ThemeChoices.choices, required=False)
    theme_override = serializers.ChoiceField(
        choices=ThemeChoices.choices, required=False, allow_blank=True
    )
    slides = SlidesField(
        required=False,
        help_text="`template` manba; nashr qilinganda nashr qoidalaridan o'tishi shart. "
        "Boshqa manbalarda e'tiborsiz",
    )
    pptx_template = serializers.UUIDField(required=False, help_text="Faqat `json` manba")
    deck = serializers.JSONField(required=False, help_text="Faqat `json` manba")


class PresentationListQuerySerializer(serializers.Serializer):
    q = serializers.CharField(required=False, allow_blank=True, max_length=100)
    status = serializers.ChoiceField(choices=Status.choices, required=False)
    source = serializers.ChoiceField(choices=Source.choices, required=False)
    subject = serializers.SlugField(required=False, max_length=80, help_text="Fan slug'i")
    theme = serializers.ChoiceField(
        choices=ThemeChoices.choices, required=False, help_text="Asosiy tema kaliti"
    )
    grade = serializers.IntegerField(required=False, min_value=1, max_value=11)
    book = serializers.UUIDField(required=False, help_text="Darslik: shu kitob mavzularidagilari")


class HtmlUploadSerializer(serializers.Serializer):
    file = serializers.FileField(help_text="To'liq HTML hujjat (`<!doctype html>`), UTF-8")
    cover = serializers.ImageField(
        required=False, help_text="Muqova (JPEG/PNG/WebP), katalog kartasida"
    )


class DeckExportSerializer(serializers.Serializer):
    format = serializers.CharField()
    version = serializers.IntegerField()
    title = serializers.CharField()
    subject = serializers.ChoiceField(choices=ThemeChoices.choices)
    slides = SlidesField()


class DeckImportRequestSerializer(serializers.Serializer):
    deck = serializers.JSONField(help_text="Eksport formati yoki slaydlar ro'yxati.")


class DeckImportPreviewSerializer(serializers.Serializer):
    valid = serializers.BooleanField()
    title = serializers.CharField(allow_blank=True)
    subject = serializers.ChoiceField(choices=ThemeChoices.choices, allow_null=True)
    slides = SlidesField()
    slide_count = serializers.IntegerField()
    errors = serializers.DictField(child=serializers.ListField(child=serializers.CharField()))


class DeckValidateRequestSerializer(serializers.Serializer):
    deck = serializers.JSONField()
    pptx_template = serializers.UUIDField(
        required=False,
        help_text="Shablon: uning turi (`legacy`/`design`) ruxsat etilgan type'larni belgilaydi. "
        "Berilmasa — JSON'da yangi type bo'lsa yangi qoidalar",
    )


class DeckPreviewRequestSerializer(serializers.Serializer):
    deck = serializers.JSONField()
    pptx_template = serializers.UUIDField()
    topic = serializers.CharField(max_length=200, required=False, allow_blank=True)


class DeckPreviewWarningSerializer(serializers.Serializer):
    slide = serializers.IntegerField(help_text="Slayd indeksi (0 dan)")
    text = serializers.CharField(help_text="Matn boshi (60 belgi)")


class DeckPreviewSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    render_status = serializers.ChoiceField(choices=RenderStatus.choices)
    render_error = serializers.CharField()
    page_count = serializers.IntegerField()
    pdf_url = serializers.CharField(allow_null=True)
    pptx_url = serializers.CharField(allow_null=True)
    warnings = DeckPreviewWarningSerializer(
        many=True, help_text="Eng kichik shriftda ham sig'magan matnlar — qisqartirish kerak"
    )
    created_at = serializers.DateTimeField()


TONES = ["light", "dark"]
SLIDE_BACKGROUNDS = ["title", "content"]


class SlideFieldLimitSerializer(serializers.Serializer):
    path = serializers.CharField(help_text="Nuqtali yo'l, ro'yxat elementi `*` (`items.*.text`)")
    kind = serializers.ChoiceField(choices=["text", "list", "number", "boolean"])
    min = serializers.IntegerField(allow_null=True)
    max = serializers.IntegerField(allow_null=True)
    required = serializers.BooleanField()


class SlideTypeSerializer(serializers.Serializer):
    type = serializers.CharField()
    stage = serializers.IntegerField()
    background = serializers.ChoiceField(choices=SLIDE_BACKGROUNDS)
    sample = serializers.JSONField()
    fields = SlideFieldLimitSerializer(many=True)


class SlideTypesSerializer(serializers.Serializer):
    min_slides = serializers.IntegerField()
    max_slides = serializers.IntegerField()
    first = serializers.CharField()
    last = serializers.CharField()
    types = SlideTypeSerializer(many=True)
    sample_deck = serializers.JSONField(help_text="To'liq namuna taqdimot (`{topic, slides}`)")


class DeckValidateResponseSerializer(serializers.Serializer):
    valid = serializers.BooleanField()
    slides = DeckSlidesField()
    slide_count = serializers.IntegerField()
    errors = serializers.DictField(child=serializers.ListField(child=serializers.CharField()))


# --- PPTX shablonlar ---


class HtmlThemeStyleSerializer(serializers.Serializer):
    """PPTX renderer'dagi `deck.style.Style` (ranglar `RRGGBB`)."""

    heading_font = serializers.CharField()
    body_font = serializers.CharField()
    text = serializers.CharField(help_text="Fondagi asosiy matn")
    muted = serializers.CharField(help_text="Fondagi ikkinchi darajali matn")
    accent = serializers.CharField()
    accent2 = serializers.CharField()
    on_accent = serializers.CharField(help_text="Accent ustidagi matn")
    card = serializers.CharField(help_text="Karta foni")
    card_alpha = serializers.IntegerField(
        allow_null=True, help_text="Karta shaffofligi (foiz, 100 — to'liq); null — to'liq"
    )
    card_text = serializers.CharField()
    card_muted = serializers.CharField()
    tone = serializers.ChoiceField(choices=["light", "dark"])
    heading = serializers.CharField(allow_blank=True, help_text="Sarlavha rangi; bo'sh — `text`")
    border = serializers.CharField(allow_null=True, help_text="Karta chegarasi rangi")
    border_pt = serializers.FloatField(help_text="Karta chegarasi (pt); 0 — chegarasiz")


class SafeAreaSerializer(serializers.Serializer):
    left = serializers.FloatField()
    top = serializers.FloatField()
    right = serializers.FloatField()
    bottom = serializers.FloatField()


class HtmlThemeKindSerializer(serializers.Serializer):
    style = HtmlThemeStyleSerializer()
    safe_area = SafeAreaSerializer(help_text="Matn hududi: chetlardan foizda")
    surface = serializers.CharField(help_text="Xavfsiz hudud ichidagi fonning o'rtacha rangi")
    background_url = serializers.CharField(
        allow_null=True, help_text="Matnsiz fon rasmi (1920 × 1080 WebP)"
    )


class HtmlThemeExtraSerializer(serializers.Serializer):
    id = serializers.CharField(help_text="Fon nomi: `slide_<shablondagi slayd raqami>`")
    number = serializers.IntegerField(help_text="Shablondagi slayd raqami (1 dan)")
    surface = serializers.CharField(help_text="Xavfsiz hudud ichidagi fonning o'rtacha rangi")
    background_url = serializers.CharField(allow_null=True, help_text="Matnsiz fon rasmi")


class HtmlThemeSerializer(serializers.Serializer):
    version = serializers.IntegerField()
    title = HtmlThemeKindSerializer()
    content = HtmlThemeKindSerializer()
    extra_backgrounds = HtmlThemeExtraSerializer(
        many=True,
        help_text="Titul va oddiy slayddan boshqa shablon fonlari (Canva: 3-, 4-, 5-slayd…); "
        "har slayd turiga `slide_backgrounds` orqali tanlanadi",
    )


def html_theme_data(theme: dict) -> dict | None:
    """Saqlangan tema → API (fon kaliti → URL); bo'sh yoki to'liq bo'lmasa None."""
    if not theme or not all(isinstance(theme.get(kind), dict) for kind in ("title", "content")):
        return None
    data = {"version": theme.get("version", 1)}
    for kind in ("title", "content"):
        part = theme[kind]
        data[kind] = {
            "style": part["style"],
            "safe_area": part["safe_area"],
            "surface": part["surface"],
            "background_url": file_url(part.get("background", "")),
        }
    data["extra_backgrounds"] = [
        {
            "id": extra["id"],
            "number": extra["number"],
            "surface": extra["surface"],
            "background_url": file_url(extra.get("background", "")),
        }
        for extra in theme.get("extras") or []
        if isinstance(extra, dict) and extra.get("background")
    ]
    return data


def backgrounds_data(backgrounds: dict | None) -> dict:
    """Saqlangan tur fonlari → API: o'z rasm uchun `url` qo'shiladi (saqlashda faqat `path`)."""
    out: dict = {}
    for slide_type, bg in (backgrounds or {}).items():
        item = dict(bg)
        if item.get("mode") == "image":
            item["url"] = file_url(item.get("path", ""))
        out[slide_type] = item
    return out


class PptxTemplateSerializer(serializers.ModelSerializer):
    subject = serializers.CharField(source="subject_slug", read_only=True)
    file_url = serializers.SerializerMethodField(help_text="Yuklangan shablon fayli")
    deck_count = serializers.IntegerField(read_only=True, help_text="Shu shablondagi taqdimotlar")
    layouts = serializers.DictField(
        child=serializers.ListField(child=serializers.CharField()),
        read_only=True,
        help_text="Maket → topilgan matn joylari",
    )
    fonts = serializers.ListField(child=serializers.CharField(), read_only=True)
    missing_fonts = serializers.ListField(
        child=serializers.CharField(),
        read_only=True,
        help_text="Serverda yo'q shriftlar: PDF'da o'xshashi bilan almashadi",
    )
    kind = serializers.ChoiceField(
        choices=TemplateKind.choices,
        read_only=True,
        help_text="`legacy` — 8 ta maket (eski JSON); `design` — slaydni kod chizadi",
    )
    design = serializers.SerializerMethodField(help_text="`design` shablon sozlamasi")
    preview_url = serializers.SerializerMethodField(
        help_text="Kartadagi rasm: titul slayd namunasi (WebP); hali chizilmagan bo'lsa null"
    )
    layout_fill = serializers.CharField(
        read_only=True,
        help_text="Maket kelib chiqishi: `pending` — avtomatik to'ldirilmoqda, `auto` — "
        "avtomatik to'ldirilgan (tekshirib ko'ring), `manual` — admin saqlagan, bo'sh — standart",
    )
    layout_source_id = serializers.UUIDField(
        read_only=True, allow_null=True, help_text="Avtomatik to'ldirish manbasi shablon"
    )
    font_choices = serializers.SerializerMethodField(
        help_text="Sozlamada tanlash mumkin bo'lgan shriftlar (serverda bor)"
    )
    html_theme = serializers.SerializerMethodField(
        help_text="HTML renderer temasi (fonlar, uslub); chizilmagan yoki `legacy` — null"
    )
    slide_layouts = serializers.JSONField(
        read_only=True,
        help_text="HTML slayd elementlari maketi: `{tur: {element: {x,y,w,h,visible,style}}}` "
        "(foizda); bo'sh — standart maket",
    )
    slide_backgrounds = serializers.SerializerMethodField(
        help_text="Tur bo'yicha fon: `{tur: {mode: template|image|color|gradient, …, overlay}}`; "
        "turi yo'q — shablonning o'z foni. O'z rasmda `url` qo'shiladi"
    )

    class Meta:
        model = PptxTemplate
        fields = (
            "id",
            "name",
            "subject",
            "size",
            "file_url",
            "preview_url",
            "html_theme",
            "slide_layouts",
            "slide_backgrounds",
            "is_base_layout",
            "layout_fill",
            "layout_source_id",
            "font_choices",
            "layouts",
            "kind",
            "design",
            "fonts",
            "missing_fonts",
            "deck_count",
            "created_at",
        )
        read_only_fields = fields

    @extend_schema_field(DesignSettings)
    def get_design(self, obj: PptxTemplate) -> dict | None:
        return obj.design if obj.kind == TemplateKind.DESIGN else None

    def get_file_url(self, obj: PptxTemplate) -> str | None:
        return obj.file.url if obj.file else None

    def get_font_choices(self, obj: PptxTemplate) -> list[str]:
        return list(FONT_CHOICES)

    def get_preview_url(self, obj: PptxTemplate) -> str | None:
        return file_url(obj.preview)

    @extend_schema_field(HtmlThemeSerializer(allow_null=True))
    def get_html_theme(self, obj: PptxTemplate) -> dict | None:
        return html_theme_data(obj.html_theme)

    @extend_schema_field(serializers.DictField())
    def get_slide_backgrounds(self, obj: PptxTemplate) -> dict:
        return backgrounds_data(obj.slide_backgrounds)


class PptxTemplateUploadSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=120)
    subject = serializers.SlugField(max_length=80)
    file = serializers.FileField(
        help_text="`.pptx`: `content` maketi (va ixtiyoriy `title`) yoki slaydlar (Canva: 1 — "
        f"titul, 2 — oddiy slayd foni). Eski: 8 ta maket ({', '.join(LAYOUT_RULES)})"
    )
    layout_from = serializers.CharField(
        required=False,
        allow_blank=True,
        help_text="Slayd maketi manbasi: bo'sh — asosiy (base) shablon, `none` — standart maket, "
        "aks holda shablon id'si. Maket fon tayyor bo'lgach ranglari moslab to'ldiriladi",
    )


class TemplateBaseSerializer(serializers.Serializer):
    is_base_layout = serializers.BooleanField(
        help_text="Asosiy maket qilish (boshqasidan olinadi) yoki olib tashlash"
    )


class TemplateAutofillSerializer(serializers.Serializer):
    source = serializers.UUIDField(
        required=False,
        help_text="Manba shablon; berilmasa — asosiy (base) shablon. Joriy maket ustiga yoziladi",
    )


class EdgesSerializer(serializers.Serializer):
    left = serializers.FloatField(min_value=0, max_value=80)
    top = serializers.FloatField(min_value=0, max_value=80)
    right = serializers.FloatField(min_value=0, max_value=80)
    bottom = serializers.FloatField(min_value=0, max_value=80)


class SafeAreasSerializer(serializers.Serializer):
    title = EdgesSerializer()
    content = EdgesSerializer()


class TonesSerializer(serializers.Serializer):
    title = serializers.ChoiceField(choices=TONES)
    content = serializers.ChoiceField(choices=TONES)


def _hex(value: str | None) -> str | None:
    return value.lstrip("#").upper() if value else None


def _color_field(help_text: str):
    return serializers.RegexField(
        r"^#?[0-9A-Fa-f]{6}$", required=False, allow_null=True, help_text=help_text
    )


class KindColorsSerializer(serializers.Serializer):
    """Bitta slayd turi (titul yoki oddiy) ranglari; `null` — shablondan avtomatik."""

    heading = _color_field("Slayd sarlavhasi")
    text = _color_field("Fondagi matn")
    card = _color_field("Karta foni")
    card_text = _color_field("Karta ichidagi matn")
    border = _color_field("Karta chegarasi (berilmasa — accent)")

    def validate(self, attrs):
        return {key: _hex(value) for key, value in attrs.items()}


class ColorsSerializer(serializers.Serializer):
    title = KindColorsSerializer(required=False)
    content = KindColorsSerializer(required=False)


class PptxTemplateDesignUpdateSerializer(serializers.Serializer):
    """`design` shablon sozlamasini o'zgartirish (berilgan maydonlar almashadi)."""

    name = serializers.CharField(
        max_length=120, required=False, help_text="Shablon nomi (barcha turdagi shablonlarda)"
    )
    safe_area = SafeAreasSerializer(required=False, help_text="Chetlardan foizda")
    text_tone = TonesSerializer(required=False, help_text="`light` — och matn, `dark` — to'q")
    title_slide = serializers.IntegerField(min_value=1, required=False, allow_null=True)
    content_slide = serializers.IntegerField(min_value=1, required=False, allow_null=True)
    accent = serializers.RegexField(
        r"^#?[0-9A-Fa-f]{6}$",
        required=False,
        allow_null=True,
        help_text="Ajratilgan rang `RRGGBB`; `null` — shablondan taxmin",
    )

    heading_font = serializers.ChoiceField(
        choices=FONT_CHOICES, required=False, allow_null=True, help_text="`null` — shablondan"
    )
    body_font = serializers.ChoiceField(
        choices=FONT_CHOICES, required=False, allow_null=True, help_text="`null` — shablondan"
    )
    colors = ColorsSerializer(
        required=False, help_text="Titul va oddiy slayd ranglari (berilgan tur to'liq almashadi)"
    )
    border_width = serializers.FloatField(
        min_value=0, max_value=6, required=False, help_text="Karta chegarasi (pt), 0 — chegarasiz"
    )

    def validate_accent(self, value: str | None) -> str | None:
        return _hex(value)


class PptxTemplateThemePreviewSerializer(PptxTemplateDesignUpdateSerializer):
    """Ko'rik: sozlama o'zgarishi saqlanmasdan temaga qo'llanadi (fon slaydi tanlovisiz)."""

    name = None
    title_slide = None
    content_slide = None


class SlideLayoutsSerializer(serializers.Serializer):
    """HTML slayd elementlari maketi (`deck.layouts`)."""

    slide_layouts = serializers.JSONField(
        help_text="`{tur: {element: {x,y,w,h,visible,style}}}`, x/y/w/h — slayd o'lchamiga "
        "nisbatan foizda; `style` — fontFamily, fontSize (% eniga), color (#RRGGBB), fontWeight, "
        "fontStyle, textAlign, lineHeight, autoFit. `{}` — standartga qaytarish"
    )
    slide_backgrounds = serializers.JSONField(
        required=False,
        help_text="Tur fonlari: `{tur: {mode: template|image|color|gradient, ref | path+fit+"
        "surface | color | from+to+angle, overlay: {color, opacity}}}`. Berilmasa — "
        "o'zgarmaydi; `{}` — hamma tur o'z foniga qaytadi",
    )

    def validate_slide_layouts(self, value):
        from .deck import layouts

        try:
            return layouts.clean(value)
        except layouts.LayoutError as exc:
            raise serializers.ValidationError({exc.path or "slide_layouts": [exc.code]}) from exc

    def validate_slide_backgrounds(self, value):
        from .deck import layouts

        try:
            return layouts.clean_backgrounds(value)
        except layouts.LayoutError as exc:
            raise serializers.ValidationError(
                {exc.path or "slide_backgrounds": [exc.code]}
            ) from exc


# --- O'quvchi jarayoni ---


class QuizScoreSerializer(serializers.Serializer):
    score = serializers.IntegerField(min_value=0, max_value=50)
    total = serializers.IntegerField(min_value=1, max_value=50)


class PresentationProgressSerializer(serializers.ModelSerializer):
    presentation_id = serializers.UUIDField(read_only=True)
    completed_slides = serializers.ListField(child=serializers.CharField(), read_only=True)
    quiz_scores = serializers.DictField(child=QuizScoreSerializer(), read_only=True)
    updated_at = serializers.DateTimeField(source="client_updated_at", read_only=True)

    class Meta:
        model = PresentationProgress
        fields = ("presentation_id", "last_slide", "completed_slides", "quiz_scores", "updated_at")
        read_only_fields = fields


class PresentationProgressWriteSerializer(serializers.Serializer):
    last_slide = serializers.IntegerField(min_value=0, max_value=100)
    completed_slides = serializers.ListField(
        child=serializers.CharField(max_length=32), max_length=100, default=list
    )
    quiz_scores = serializers.DictField(child=QuizScoreSerializer(), default=dict)
    updated_at = serializers.DateTimeField(required=False)


# --- Admin analitikasi va yuklab olish ---


class PresentationStatEventSerializer(serializers.Serializer):
    kind = serializers.ChoiceField(choices=["open"])


class PresentationDownloadSerializer(serializers.Serializer):
    url = serializers.CharField()
    filename = serializers.CharField()


class PresentationDashboardTotalsSerializer(serializers.Serializer):
    presentations = serializers.IntegerField()
    published = serializers.IntegerField()
    draft = serializers.IntegerField()
    visible = serializers.IntegerField(help_text="Saytda hozir ko'rinadiganlar")
    textbook = serializers.IntegerField(help_text="Darslik mavzusiga bog'langanlar")
    free = serializers.IntegerField(help_text="Erkin mavzudagilar")
    problems = serializers.IntegerField(help_text="Fayli yo'q yoki tayyorlashda xato")
    opens = serializers.IntegerField(help_text="Davrdagi ochilishlar")
    all_time_opens = serializers.IntegerField()
    opened_presentations = serializers.IntegerField(help_text="Davrda kamida bir marta ochilgan")
    learners = serializers.IntegerField(help_text="Davrda jarayoni yozilgan o'quvchilar")
    never_opened = serializers.IntegerField(help_text="Saytda bor, lekin hech ochilmagan")


class PresentationDashboardDaySerializer(serializers.Serializer):
    day = serializers.DateField()
    opens = serializers.IntegerField()


class PresentationDashboardSourceSerializer(serializers.Serializer):
    source = serializers.ChoiceField(choices=["pptx", "json", "pdf", "html", "template"])
    presentations = serializers.IntegerField()
    opens = serializers.IntegerField()


class PresentationDashboardSubjectSerializer(serializers.Serializer):
    slug = serializers.CharField(allow_null=True)
    title = LocalizedField(allow_null=True)
    presentations = serializers.IntegerField()
    published = serializers.IntegerField()
    opens = serializers.IntegerField()


class PresentationDashboardGradeSerializer(serializers.Serializer):
    grade = serializers.IntegerField()
    presentations = serializers.IntegerField()
    opens = serializers.IntegerField()


class PresentationDashboardRowSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    title = serializers.CharField()
    topic = serializers.CharField()
    source = serializers.CharField()
    pptx = serializers.BooleanField()
    status = serializers.CharField()
    grade = serializers.IntegerField()
    subject = serializers.CharField(allow_null=True)
    subject_title = LocalizedField(allow_null=True)
    book_title = LocalizedField(allow_null=True)
    book_id = serializers.UUIDField(allow_null=True)
    chapter_id = serializers.UUIDField(allow_null=True)
    opens = serializers.IntegerField()
    learners = serializers.IntegerField()


class PresentationDashboardAttentionSerializer(PresentationDashboardRowSerializer):
    problem = serializers.ChoiceField(choices=["render_failed", "no_file", "draft"])


class PresentationCoverageBookSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    title = LocalizedField()
    subject_title = LocalizedField()
    status = serializers.CharField()
    chapters = serializers.IntegerField()
    covered = serializers.IntegerField(help_text="Taqdimoti bor mavzular (har qanday holat)")
    published = serializers.IntegerField(help_text="Nashr qilingan taqdimoti bor mavzular")


class PresentationCoverageGradeSerializer(serializers.Serializer):
    grade = serializers.IntegerField()
    chapters = serializers.IntegerField()
    covered = serializers.IntegerField()
    books = PresentationCoverageBookSerializer(many=True)


class PresentationDashboardSerializer(serializers.Serializer):
    days = serializers.IntegerField()
    totals = PresentationDashboardTotalsSerializer()
    daily = PresentationDashboardDaySerializer(many=True)
    by_source = PresentationDashboardSourceSerializer(many=True)
    by_subject = PresentationDashboardSubjectSerializer(many=True)
    by_grade = PresentationDashboardGradeSerializer(many=True)
    top = PresentationDashboardRowSerializer(many=True)
    attention = PresentationDashboardAttentionSerializer(many=True)
    coverage = PresentationCoverageGradeSerializer(many=True)
