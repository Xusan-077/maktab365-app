from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from .models import (
    ConversionStatus,
    Presentation,
    PresentationProgress,
    Source,
    Status,
    ThemeChoices,
)
from .schemas import INTERACTIVE_TYPES, PresentationSlides


@extend_schema_field(PresentationSlides)
class SlidesField(serializers.JSONField):
    """Slaydlar JSON'i; tekshiruv `rules.validate_slides` da (yo'l → kod xatolari)."""


class PresentationBookSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    slug = serializers.CharField()
    grade = serializers.IntegerField()
    title = serializers.JSONField()


def cover_url(obj: Presentation) -> str | None:
    from .storage import file_url

    return file_url(obj.cover_image or (obj.page_cover if obj.source == Source.PDF else ""))


class PresentationPageSerializer(serializers.Serializer):
    url = serializers.CharField()
    width = serializers.IntegerField()
    height = serializers.IntegerField()


class PresentationSerializer(serializers.ModelSerializer):
    """Ochiq javob (o'quvchi ham ko'radi)."""

    chapter_id = serializers.UUIDField(read_only=True)
    chapter_title = serializers.CharField(source="chapter.title", read_only=True)
    book = serializers.SerializerMethodField()
    theme = serializers.ChoiceField(choices=ThemeChoices.choices, read_only=True)
    slides = SlidesField(read_only=True)
    slide_count = serializers.IntegerField(read_only=True)
    pages = serializers.SerializerMethodField(
        help_text="PDF manba: slaydlar rasmlari (WebP). PDF faylning o'zi ochiq javobda yo'q — "
        "o'quvchi uni yuklab ololmaydi (fayl faqat admin javobida, `pdf_url`)"
    )
    html_url = serializers.SerializerMethodField(
        help_text="HTML manba: o'z-o'zidan ishlaydigan taqdimot fayli (`?embed=1` bilan ochiladi)"
    )
    cover_url = serializers.SerializerMethodField(
        help_text="Muqova: admin yuklagan rasm, bo'lmasa PDF'ning 1-sahifasi"
    )

    class Meta:
        model = Presentation
        fields = (
            "id",
            "slug",
            "title",
            "chapter_id",
            "chapter_title",
            "book",
            "subject",
            "theme",
            "grade",
            "source",
            "status",
            "slides",
            "slide_count",
            "pages",
            "html_url",
            "cover_url",
            "published_at",
            "updated_at",
        )
        read_only_fields = fields

    def get_html_url(self, obj: Presentation) -> str | None:
        from .storage import file_url

        return file_url(obj.html_file) if obj.source == Source.HTML else None

    def get_cover_url(self, obj: Presentation) -> str | None:
        return cover_url(obj)

    @extend_schema_field(PresentationBookSerializer)
    def get_book(self, obj: Presentation) -> dict:
        book = obj.chapter.book
        return {"id": book.pk, "slug": book.slug, "grade": book.grade, "title": book.title}

    @extend_schema_field(PresentationPageSerializer(many=True))
    def get_pages(self, obj: Presentation) -> list[dict]:
        # PDF sahifalari rasmlari (`pages.render_pdf_pages`): `{key, width, height}` ro'yxati.
        from .storage import page_url

        return [
            {"url": page_url(item["key"]), "width": item["width"], "height": item["height"]}
            for item in obj.page_images
        ]


class PresentationCatalogSubjectSerializer(serializers.Serializer):
    slug = serializers.CharField()
    title = serializers.JSONField()


class PresentationCatalogBookSerializer(PresentationBookSerializer):
    subject = PresentationCatalogSubjectSerializer(allow_null=True)


class PresentationCardSerializer(serializers.ModelSerializer):
    """Ochiq katalog kartasi: slaydlarsiz, faqat ko'rinish uchun yig'ma."""

    chapter_id = serializers.UUIDField(read_only=True)
    chapter_title = serializers.CharField(source="chapter.title", read_only=True)
    book = serializers.SerializerMethodField()
    theme = serializers.ChoiceField(choices=ThemeChoices.choices, read_only=True)
    slide_count = serializers.IntegerField(read_only=True)
    summary = serializers.SerializerMethodField()
    slide_types = serializers.SerializerMethodField()
    interactive_count = serializers.SerializerMethodField()
    quiz_questions = serializers.SerializerMethodField()
    cover_url = serializers.SerializerMethodField(
        help_text="Muqova: admin yuklagan rasm yoki PDF'ning 1-sahifasi; bo'lmasa karta fan "
        "temasida chiziladi"
    )

    class Meta:
        model = Presentation
        fields = (
            "id",
            "title",
            "chapter_id",
            "chapter_title",
            "book",
            "theme",
            "grade",
            "slide_count",
            "summary",
            "slide_types",
            "interactive_count",
            "quiz_questions",
            "source",
            "cover_url",
            "updated_at",
        )
        read_only_fields = fields

    def get_cover_url(self, obj: Presentation) -> str | None:
        return cover_url(obj)

    @extend_schema_field(PresentationCatalogBookSerializer)
    def get_book(self, obj: Presentation) -> dict:
        book = obj.chapter.book
        subject = book.subject
        return {
            "id": book.pk,
            "slug": book.slug,
            "grade": book.grade,
            "title": book.title,
            "subject": {"slug": subject.slug, "title": subject.title} if subject else None,
        }

    def get_summary(self, obj: Presentation) -> str:
        """Sarlavha slaydining kirish matni (`**qalin**`, `$…$` bilan — klient tozalaydi)."""
        first = obj.slides[0] if obj.slides else {}
        return str(first.get("intro", "")) if first.get("type") == "title" else ""

    def get_slide_types(self, obj: Presentation) -> list[str]:
        """Takrorlanmas turlar, slaydlardagi tartibda."""
        return list(dict.fromkeys(str(slide.get("type", "")) for slide in obj.slides))

    def get_interactive_count(self, obj: Presentation) -> int:
        return sum(1 for slide in obj.slides if slide.get("type") in INTERACTIVE_TYPES)

    def get_quiz_questions(self, obj: Presentation) -> int:
        return sum(
            len(slide.get("questions", [])) for slide in obj.slides if slide.get("type") == "quiz"
        )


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


class PresentationAdminSerializer(PresentationSerializer):
    theme_override = serializers.CharField(read_only=True)
    html_size = serializers.IntegerField(read_only=True)
    pdf_size = serializers.IntegerField(read_only=True)
    conversion_status = serializers.ChoiceField(choices=ConversionStatus.choices, read_only=True)
    conversion_progress = serializers.IntegerField(read_only=True)
    conversion_error = serializers.CharField(read_only=True)
    pdf_url = serializers.SerializerMethodField(
        help_text="PDF manba: asl fayl — faqat admin panelida (ko'rish va yuklab olish)"
    )
    custom_cover = serializers.SerializerMethodField(
        help_text="Muqova admin yuklagan rasmmi (`false` — PDF'ning 1-sahifasi yoki yo'q)"
    )

    class Meta(PresentationSerializer.Meta):
        fields = (
            *PresentationSerializer.Meta.fields,
            "pdf_url",
            "custom_cover",
            "theme_override",
            "conversion_status",
            "conversion_progress",
            "conversion_error",
            "html_size",
            "pdf_size",
            "created_at",
        )
        read_only_fields = fields

    def get_pdf_url(self, obj: Presentation) -> str | None:
        if obj.source != Source.PDF or not obj.pdf_file:
            return None
        return obj.pdf_file.url

    def get_custom_cover(self, obj: Presentation) -> bool:
        return bool(obj.cover_image)


class CoverUploadSerializer(serializers.Serializer):
    cover = serializers.ImageField(help_text="Muqova (JPEG/PNG/WebP), katalog kartasida")


class PresentationCreateSerializer(serializers.Serializer):
    chapter_id = serializers.UUIDField()
    title = serializers.CharField(max_length=200)
    source = serializers.ChoiceField(choices=Source.choices, default=Source.TEMPLATE)
    subject = serializers.ChoiceField(choices=ThemeChoices.choices, required=False)
    theme_override = serializers.ChoiceField(
        choices=ThemeChoices.choices, required=False, allow_blank=True
    )
    slides = SlidesField(required=False)


class PresentationUpdateSerializer(serializers.Serializer):
    title = serializers.CharField(max_length=200, required=False)
    subject = serializers.ChoiceField(choices=ThemeChoices.choices, required=False)
    theme_override = serializers.ChoiceField(
        choices=ThemeChoices.choices, required=False, allow_blank=True
    )
    slides = SlidesField(required=False)


class PresentationListQuerySerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=Status.choices, required=False)
    subject = serializers.ChoiceField(choices=ThemeChoices.choices, required=False)
    q = serializers.CharField(required=False, allow_blank=True, max_length=100)
    grade = serializers.IntegerField(required=False, min_value=1, max_value=11)
    book_subject = serializers.SlugField(
        required=False, max_length=80, help_text="Kitob fanining slug'i (tema emas)"
    )
    book = serializers.UUIDField(required=False, help_text="Darslik id'si")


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
