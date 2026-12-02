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
from .schemas import PresentationSlides


@extend_schema_field(PresentationSlides)
class SlidesField(serializers.JSONField):
    """Slaydlar JSON'i; tekshiruv `rules.validate_slides` da (yo'l → kod xatolari)."""


class PresentationBookSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    slug = serializers.CharField()
    grade = serializers.IntegerField()
    title = serializers.JSONField()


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
    pages = serializers.SerializerMethodField()
    pdf_download = serializers.SerializerMethodField()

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
            "pdf_download",
            "published_at",
            "updated_at",
        )
        read_only_fields = fields

    @extend_schema_field(PresentationBookSerializer)
    def get_book(self, obj: Presentation) -> dict:
        book = obj.chapter.book
        return {"id": book.pk, "slug": book.slug, "grade": book.grade, "title": book.title}

    @extend_schema_field(PresentationPageSerializer(many=True))
    def get_pages(self, obj: Presentation) -> list[dict]:
        # PDF betlari (5-bosqich): `page_images` — `{key, width, height}` ro'yxati.
        from .storage import page_url

        return [
            {"url": page_url(item["key"]), "width": item["width"], "height": item["height"]}
            for item in obj.page_images
        ]

    def get_pdf_download(self, obj: Presentation) -> bool:
        return obj.source == Source.PDF and bool(obj.pdf_file)


class PresentationAdminSerializer(PresentationSerializer):
    theme_override = serializers.CharField(read_only=True)
    conversion_status = serializers.ChoiceField(choices=ConversionStatus.choices, read_only=True)
    conversion_progress = serializers.IntegerField(read_only=True)
    conversion_error = serializers.CharField(read_only=True)

    class Meta(PresentationSerializer.Meta):
        fields = (
            *PresentationSerializer.Meta.fields,
            "theme_override",
            "conversion_status",
            "conversion_progress",
            "conversion_error",
            "created_at",
        )
        read_only_fields = fields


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
