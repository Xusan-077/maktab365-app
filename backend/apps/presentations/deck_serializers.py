from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from .deck_schemas import DeckSlides
from .deck_templates import TEMPLATE_IDS
from .models import PptxTemplate, Presentation, Source
from .pptx_rules import LAYOUT_RULES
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
        help_text="PDF va PPTX shablonli: 1-sahifadan muqova (bo'lsa); kod shablonli JSON: yo'q — "
        "karta tema bilan chiziladi"
    )
    pptx_template = serializers.UUIDField(
        source="pptx_template_id",
        read_only=True,
        allow_null=True,
        help_text="PPTX shablon (bo'lsa `template_id` bo'sh, sayt PDF'ni ko'rsatadi)",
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
            "pptx_template",
            "slide_count",
            "cover_url",
            "updated_at",
        )
        read_only_fields = fields

    @extend_schema_field(serializers.JSONField())
    def get_subject_title(self, obj: Presentation) -> dict | None:
        return self.context.get("subject_titles", {}).get(obj.subject_slug)

    def get_cover_url(self, obj: Presentation) -> str | None:
        return file_url(obj.page_cover) if obj.page_cover else None


class DeckSerializer(DeckCardSerializer):
    """Ochiq sahifa: slaydlar (JSON) yoki PDF manzili."""

    slides = DeckSlidesField(read_only=True)
    pdf_url = serializers.SerializerMethodField(
        help_text="PDF manba yoki PPTX shablondan tayyorlangan PDF (bo'lsa — sayt shuni ko'rsatadi)"
    )
    pptx_url = serializers.SerializerMethodField(help_text="PPTX shablonli: tayyor `.pptx` fayl")

    class Meta(DeckCardSerializer.Meta):
        fields = (*DeckCardSerializer.Meta.fields, "slides", "pdf_url", "pptx_url")
        read_only_fields = fields

    def get_pdf_url(self, obj: Presentation) -> str | None:
        return obj.pdf_file.url if obj.pdf_file else None

    def get_pptx_url(self, obj: Presentation) -> str | None:
        return file_url(obj.pptx_file)


class DeckAdminSerializer(DeckSerializer):
    pdf_size = serializers.IntegerField(read_only=True)
    page_cover = serializers.SerializerMethodField(
        help_text="PDF 1-sahifasidan avtomatik muqova bormi (`false` — admin sahifasi uni "
        "brauzerda chizib `page-cover/` ga yuklaydi)"
    )

    class Meta(DeckSerializer.Meta):
        fields = (
            *DeckSerializer.Meta.fields,
            "status",
            "pdf_size",
            "page_cover",
            "render_status",
            "render_error",
            "created_at",
        )
        read_only_fields = fields

    def get_page_cover(self, obj: Presentation) -> bool:
        return bool(obj.page_cover)


class DeckCreateSerializer(serializers.Serializer):
    subject = serializers.SlugField(max_length=80, help_text="Fan slug'i (`content.Subject`)")
    grade = serializers.IntegerField(min_value=1, max_value=11)
    topic = serializers.CharField(max_length=200)
    source = serializers.ChoiceField(choices=DECK_SOURCES)
    template_id = serializers.ChoiceField(choices=TEMPLATE_CHOICES, required=False)
    pptx_template = serializers.UUIDField(
        required=False, help_text="PPTX shablon id'si (`template_id` o'rniga)"
    )
    deck = serializers.JSONField(
        required=False, help_text="JSON manba: `{subject, grade, topic, slides: [...]}`"
    )

    def validate(self, attrs):
        if attrs["source"] != Source.JSON:
            return attrs
        errors = {}
        if not attrs.get("template_id") and not attrs.get("pptx_template"):
            errors["template_id"] = ["required"]
        if attrs.get("template_id") and attrs.get("pptx_template"):
            errors["pptx_template"] = ["one_template_only"]
        if "deck" not in attrs:
            errors["deck"] = ["required"]
        if errors:
            raise serializers.ValidationError(errors)
        return attrs


class DeckUpdateSerializer(serializers.Serializer):
    subject = serializers.SlugField(max_length=80, required=False)
    grade = serializers.IntegerField(min_value=1, max_value=11, required=False)
    topic = serializers.CharField(max_length=200, required=False)
    template_id = serializers.ChoiceField(choices=TEMPLATE_CHOICES, required=False)
    pptx_template = serializers.UUIDField(required=False)
    deck = serializers.JSONField(required=False)

    def validate(self, attrs):
        if attrs.get("template_id") and attrs.get("pptx_template"):
            raise serializers.ValidationError({"pptx_template": ["one_template_only"]})
        return attrs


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

    class Meta:
        model = PptxTemplate
        fields = (
            "id",
            "name",
            "subject",
            "size",
            "file_url",
            "layouts",
            "fonts",
            "missing_fonts",
            "deck_count",
            "created_at",
        )
        read_only_fields = fields

    def get_file_url(self, obj: PptxTemplate) -> str | None:
        return obj.file.url if obj.file else None


class PptxTemplateUploadSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=120)
    subject = serializers.SlugField(max_length=80)
    file = serializers.FileField(help_text=f"`.pptx`, maketlar: {', '.join(LAYOUT_RULES)}")
