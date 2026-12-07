from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from .deck_schemas import DeckSlides
from .models import PptxTemplate, Presentation, Source
from .pptx_rules import LAYOUT_RULES
from .storage import file_url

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
        help_text="1-sahifadan muqova (PDF yoki PPTX shablondan tayyorlangan PDF; bo'lsa)"
    )
    pptx_template = serializers.UUIDField(
        source="pptx_template_id",
        read_only=True,
        allow_null=True,
        help_text="PPTX shablon (JSON manba; sayt tayyorlangan PDF'ni ko'rsatadi)",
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


class DeckChapterSerializer(serializers.Serializer):
    """Taqdimot bog'langan darslik mavzusi (mundarija bo'limi) va uning kitobi."""

    id = serializers.UUIDField()
    title = serializers.CharField()
    book_id = serializers.UUIDField()
    book_title = serializers.JSONField(help_text="LocalizedText")
    grade = serializers.IntegerField()


class DeckAdminSerializer(DeckSerializer):
    pdf_size = serializers.IntegerField(read_only=True)
    chapter = serializers.SerializerMethodField(
        help_text="Darslik mavzusi (sinf → darslik → mundarija bo'limi); bog'lanmagan — `null`"
    )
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
            "chapter",
            "created_at",
        )
        read_only_fields = fields

    @extend_schema_field(DeckChapterSerializer(allow_null=True))
    def get_chapter(self, obj: Presentation) -> dict | None:
        chapter = obj.chapter
        if chapter is None:
            return None
        book = chapter.book
        return {
            "id": chapter.pk,
            "title": chapter.title,
            "book_id": book.pk,
            "book_title": book.title,
            "grade": book.grade,
        }

    def get_page_cover(self, obj: Presentation) -> bool:
        return bool(obj.page_cover)


CHAPTER_HELP = (
    "Darslik mavzusi (mundarija bo'limi) id'si: fan, sinf va mavzu nomi kitobdan olinadi. "
    "Bitta mavzuga bitta taqdimot (409 `presentation_exists`)"
)


class DeckCreateSerializer(serializers.Serializer):
    chapter_id = serializers.UUIDField(required=False, help_text=CHAPTER_HELP)
    subject = serializers.SlugField(
        max_length=80, required=False, help_text="Fan slug'i (`content.Subject`); `chapter_id` siz"
    )
    grade = serializers.IntegerField(min_value=1, max_value=11, required=False)
    topic = serializers.CharField(max_length=200, required=False)
    source = serializers.ChoiceField(choices=DECK_SOURCES)
    pptx_template = serializers.UUIDField(
        required=False, help_text="PPTX shablon id'si (JSON manba uchun majburiy)"
    )
    deck = serializers.JSONField(
        required=False, help_text="JSON manba: `{subject, grade, topic, slides: [...]}`"
    )

    def validate(self, attrs):
        errors = {}
        if not attrs.get("chapter_id"):
            for field in ("subject", "grade", "topic"):
                if attrs.get(field) in (None, ""):
                    errors[field] = ["required"]
        if attrs["source"] != Source.JSON:
            if errors:
                raise serializers.ValidationError(errors)
            return attrs
        if not attrs.get("pptx_template"):
            errors["pptx_template"] = ["required"]
        if "deck" not in attrs:
            errors["deck"] = ["required"]
        if errors:
            raise serializers.ValidationError(errors)
        return attrs


class DeckUpdateSerializer(serializers.Serializer):
    chapter_id = serializers.UUIDField(required=False, help_text=CHAPTER_HELP)
    subject = serializers.SlugField(max_length=80, required=False)
    grade = serializers.IntegerField(min_value=1, max_value=11, required=False)
    topic = serializers.CharField(max_length=200, required=False)
    pptx_template = serializers.UUIDField(required=False)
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
    book = serializers.UUIDField(required=False, help_text="Darslik: shu kitob mavzularidagilari")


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
