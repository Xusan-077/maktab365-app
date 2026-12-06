from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from .deck_schemas import DeckSlides
from .deck_templates import TEMPLATE_IDS
from .models import Presentation, Source
from .storage import file_url

TEMPLATE_CHOICES = [(template_id, template_id) for template_id in TEMPLATE_IDS]
DECK_SOURCES = [(Source.JSON.value, "JSON"), (Source.PDF.value, "PDF")]


@extend_schema_field(DeckSlides)
class DeckSlidesField(serializers.JSONField):
    """Slaydlar JSON'i; tekshiruv `deck_rules.validate_deck` da (yo'l → kodlar xatolari)."""


class DeckCardSerializer(serializers.ModelSerializer):
    """Katalog kartasi (slaydlarsiz)."""

    subject = serializers.CharField(source="subject_slug", read_only=True)
    subject_title = serializers.SerializerMethodField()
    slide_count = serializers.IntegerField(read_only=True)
    cover_url = serializers.SerializerMethodField(
        help_text="PDF: 1-sahifadan muqova (bo'lsa); JSON: yo'q — karta tema bilan chiziladi"
    )

    class Meta:
        model = Presentation
        fields = (
            "id",
            "subject",
            "subject_title",
            "grade",
            "topic",
            "source",
            "template_id",
            "slide_count",
            "cover_url",
            "updated_at",
        )
        read_only_fields = fields

    @extend_schema_field(serializers.JSONField())
    def get_subject_title(self, obj: Presentation) -> dict | None:
        return self.context.get("subject_titles", {}).get(obj.subject_slug)

    def get_cover_url(self, obj: Presentation) -> str | None:
        return file_url(obj.page_cover) if obj.source == Source.PDF and obj.page_cover else None


class DeckSerializer(DeckCardSerializer):
    """Ochiq sahifa: slaydlar (JSON) yoki PDF manzili."""

    slides = DeckSlidesField(read_only=True)
    pdf_url = serializers.SerializerMethodField()

    class Meta(DeckCardSerializer.Meta):
        fields = (*DeckCardSerializer.Meta.fields, "slides", "pdf_url")
        read_only_fields = fields

    def get_pdf_url(self, obj: Presentation) -> str | None:
        if obj.source != Source.PDF or not obj.pdf_file:
            return None
        return obj.pdf_file.url


class DeckAdminSerializer(DeckSerializer):
    pdf_size = serializers.IntegerField(read_only=True)
    page_cover = serializers.SerializerMethodField(
        help_text="PDF 1-sahifasidan avtomatik muqova bormi (`false` — admin sahifasi uni "
        "brauzerda chizib `page-cover/` ga yuklaydi)"
    )

    class Meta(DeckSerializer.Meta):
        fields = (*DeckSerializer.Meta.fields, "status", "pdf_size", "page_cover", "created_at")
        read_only_fields = fields

    def get_page_cover(self, obj: Presentation) -> bool:
        return bool(obj.page_cover)


class DeckCreateSerializer(serializers.Serializer):
    subject = serializers.SlugField(max_length=80, help_text="Fan slug'i (`content.Subject`)")
    grade = serializers.IntegerField(min_value=1, max_value=11)
    topic = serializers.CharField(max_length=200)
    source = serializers.ChoiceField(choices=DECK_SOURCES)
    template_id = serializers.ChoiceField(choices=TEMPLATE_CHOICES, required=False)
    deck = serializers.JSONField(
        required=False, help_text="JSON manba: `{subject, grade, topic, slides: [...]}`"
    )

    def validate(self, attrs):
        if attrs["source"] == Source.JSON and not (attrs.get("template_id") and "deck" in attrs):
            raise serializers.ValidationError(
                {
                    "template_id": ["required"] if not attrs.get("template_id") else [],
                    "deck": ["required"] if "deck" not in attrs else [],
                }
            )
        return attrs


class DeckUpdateSerializer(serializers.Serializer):
    subject = serializers.SlugField(max_length=80, required=False)
    grade = serializers.IntegerField(min_value=1, max_value=11, required=False)
    topic = serializers.CharField(max_length=200, required=False)
    template_id = serializers.ChoiceField(choices=TEMPLATE_CHOICES, required=False)
    deck = serializers.JSONField(required=False)


class DeckValidateRequestSerializer(serializers.Serializer):
    deck = serializers.JSONField()


class DeckValidateResponseSerializer(serializers.Serializer):
    valid = serializers.BooleanField()
    slides = DeckSlidesField()
    slide_count = serializers.IntegerField()
    errors = serializers.DictField(child=serializers.ListField(child=serializers.CharField()))


class DeckListQuerySerializer(serializers.Serializer):
    q = serializers.CharField(required=False, allow_blank=True, max_length=100)
    grade = serializers.IntegerField(required=False, min_value=1, max_value=11)
    subject = serializers.SlugField(required=False, max_length=80)
    source = serializers.ChoiceField(choices=DECK_SOURCES, required=False)


class DeckFacetGradeSerializer(serializers.Serializer):
    grade = serializers.IntegerField()
    count = serializers.IntegerField()


class DeckFacetSubjectSerializer(serializers.Serializer):
    slug = serializers.CharField()
    title = serializers.JSONField()
    count = serializers.IntegerField()


class DeckFacetsSerializer(serializers.Serializer):
    grades = DeckFacetGradeSerializer(many=True)
    subjects = DeckFacetSubjectSerializer(many=True)
