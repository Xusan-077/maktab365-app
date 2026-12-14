from django.db import transaction
from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from . import ocr, page_images
from . import pdf_storage as storage
from .admin_serializers import LocalizedInput, StoredPathField
from .models import BookKind, CoverMode, PdfBook, Subject
from .pdf_services import allowed_transitions, chapter_errors, replace_chapters
from .serializers import LocalizedField
from .storage import covers_storage
from .tasks import generate_cover_variants


class SlidesAdminSerializer(serializers.Serializer):
    """Bo'lim prezentatsiyasi (admin): fayl nomi, slaydlar soni, hajm. Fayl kaliti chiqmaydi."""

    name = serializers.CharField()
    page_count = serializers.IntegerField()
    size_bytes = serializers.IntegerField()
    updated_at = serializers.DateTimeField(allow_null=True)


class SlidesPublicSerializer(serializers.Serializer):
    """Ochiq API: faqat slaydlar soni va hajm (fayl URL'i alohida endpoint orqali)."""

    page_count = serializers.IntegerField()
    size_bytes = serializers.IntegerField()


class ChapterLeafSerializer(serializers.Serializer):
    """Mundarija qatori. Qiymatlar `pdf_services.chapter_errors` da tekshiriladi.

    `id` yozishda ixtiyoriy: berilsa shu bo'lim joyida yangilanadi (prezentatsiyasi saqlanadi),
    berilmasa yangi bo'lim yaratiladi. `slides` faqat o'qiladi.
    """

    id = serializers.UUIDField(required=False)
    title = serializers.CharField(allow_blank=True, trim_whitespace=False)
    page = serializers.IntegerField()
    slides = SlidesAdminSerializer(read_only=True, allow_null=True)
    map_image = StoredPathField(
        "images", storage=covers_storage, required=False, help_text="`uploads/` natijasi"
    )
    map_image_url = serializers.FileField(
        source="map_image", use_url=True, read_only=True, allow_null=True
    )


class ChapterSerializer(ChapterLeafSerializer):
    """Yuqori daraja; `children` — ichki bo'limlar (ular uchun `children` yo'q: 2 daraja)."""

    children = ChapterLeafSerializer(many=True, required=False)


class PageImagesSerializer(serializers.Serializer):
    base_url = serializers.CharField(
        help_text="Papka: `<n>-480.webp`, `<n>-1200.webp`, `<n>.json` (n — bet raqami)"
    )
    aspects = serializers.ListField(
        child=serializers.FloatField(), help_text="Har betning bo'yi/eni nisbati"
    )


class PdfBookAdminSerializer(serializers.ModelSerializer):
    subject = serializers.SlugRelatedField(slug_field="slug", queryset=Subject.objects.all())
    title = LocalizedInput()
    chapters = ChapterSerializer(source="chapter_tree", many=True, required=False)
    cover = StoredPathField("covers", storage=covers_storage, required=False)
    cover_url = serializers.FileField(source="cover", use_url=True, read_only=True, allow_null=True)
    has_file = serializers.SerializerMethodField()
    upload_pending = serializers.SerializerMethodField()
    allowed_transitions = serializers.SerializerMethodField()
    has_text_layer = serializers.BooleanField(
        read_only=True,
        allow_null=True,
        help_text="Matn qatlami (kitob ichidan qidiruv); null — hali tekshirilmagan",
    )
    ocr_available = serializers.SerializerMethodField(
        help_text="OCR serverda yoqilganmi (`OCR_ENABLED`)"
    )
    pages_eligible = serializers.SerializerMethodField(
        help_text="Bet rasmlari tayyorlanadi (fayl bor va yuklab olish ochiq)"
    )

    class Meta:
        model = PdfBook
        fields = [
            "id",
            "slug",
            "title",
            "description",
            "language",
            "kind",
            "published_year",
            "allow_download",
            "download_count",
            "chapters",
            "grade",
            "subject",
            "cover",
            "cover_mode",
            "cover_url",
            "has_file",
            "size_bytes",
            "page_count",
            "status",
            "published_at",
            "upload_pending",
            "allowed_transitions",
            "has_text_layer",
            "ocr_status",
            "ocr_error",
            "ocr_updated_at",
            "ocr_available",
            "pages_status",
            "pages_done",
            "pages_error",
            "pages_eligible",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "slug",
            "download_count",
            "size_bytes",
            "page_count",
            "status",
            "published_at",
            "ocr_status",
            "ocr_error",
            "ocr_updated_at",
            "pages_status",
            "pages_done",
            "pages_error",
            "created_at",
            "updated_at",
        ]

    def _validate_subject_grade(self, attrs):
        """Fan shu sinfda o'tilishi kerak (faqat sinf yoki fan o'zgarganda tekshiriladi)."""
        if "subject" not in attrs and "grade" not in attrs:
            return
        subject = attrs.get("subject", getattr(self.instance, "subject", None))
        grade = attrs.get("grade", getattr(self.instance, "grade", None))
        if subject is not None and grade is not None and grade not in subject.grades:
            raise serializers.ValidationError({"subject": ["subject_not_in_grade"]})

    def validate_chapters(self, value):
        page_count = self.instance.page_count if self.instance is not None else 0
        if codes := chapter_errors(value, page_count):
            raise serializers.ValidationError(codes)
        return value

    def validate(self, attrs):
        self._validate_subject_grade(attrs)
        # Muqova rejimi va fayl izchil: `auto` — fayl yo'q, boshqa rejimda fayl majburiy.
        if "cover_mode" not in attrs and "cover" not in attrs:
            return attrs
        mode = attrs.get("cover_mode", getattr(self.instance, "cover_mode", CoverMode.AUTO))
        if "cover_mode" not in attrs and attrs.get("cover"):
            mode = attrs["cover_mode"] = CoverMode.CUSTOM if mode == CoverMode.AUTO else mode
        has_cover = (
            bool(attrs["cover"])
            if "cover" in attrs
            else bool(self.instance and self.instance.cover)
        )
        if mode == CoverMode.AUTO:
            attrs["cover"] = ""
        elif not has_cover:
            raise serializers.ValidationError({"cover": ["cover_required"]})
        return attrs

    def create(self, validated_data):
        chapters = validated_data.pop("chapter_tree", None)
        book = super().create(validated_data)
        if chapters is not None:
            replace_chapters(book, chapters)
        if book.cover:
            self._schedule_cover_variants(book)
        return book

    def update(self, instance, validated_data):
        chapters = validated_data.pop("chapter_tree", None)
        old_cover = instance.cover.name if instance.cover else ""
        old_mode = instance.cover_mode
        was_closed = not instance.allow_download
        book = super().update(instance, validated_data)
        if was_closed and book.allow_download:
            # Yuklab olish qayta ochildi: rasmlar (yopilganda o'chirilgan) qaytadan tayyorlanadi.
            page_images.request(book)
        new_cover = book.cover.name if book.cover else ""
        if old_cover and old_cover != new_cover:
            # Almashtirilgan/olib tashlangan eski rasm tranzaksiyadan keyin saqlashdan tozalanadi.
            transaction.on_commit(lambda: storage.delete(old_cover, covers_storage()))
        if old_cover != new_cover or old_mode != book.cover_mode:
            # Variantlar asl rasmga ergashadi: almashsa qayta yaratiladi, olib tashlansa tozalanadi.
            self._schedule_cover_variants(book)
        if chapters is not None:
            replace_chapters(book, chapters)
        return book

    @staticmethod
    def _schedule_cover_variants(book) -> None:
        transaction.on_commit(lambda: generate_cover_variants.delay(str(book.pk)))

    def get_has_file(self, book) -> bool:
        return bool(book.file)

    def get_upload_pending(self, book) -> bool:
        return bool(book.pending_file)

    def get_ocr_available(self, book) -> bool:
        return ocr.is_available()

    def get_pages_eligible(self, book) -> bool:
        return page_images.eligible(book)

    def get_allowed_transitions(self, book) -> list[str]:
        request = self.context.get("request")
        role = getattr(getattr(request, "user", None), "role", "")
        return allowed_transitions(role, book.status)


class PdfTransitionSerializer(serializers.Serializer):
    to = serializers.ChoiceField(choices=["draft", "published"])


class PdfUploadInitSerializer(serializers.Serializer):
    filename = serializers.CharField(max_length=255)
    size = serializers.IntegerField(min_value=1)
    content_type = serializers.CharField(max_length=100)


class PdfUploadPlanSerializer(serializers.Serializer):
    mode = serializers.ChoiceField(choices=["direct", "proxy"])
    part_size = serializers.IntegerField(
        help_text=(
            "direct: har bo'lak hajmi (oxirgisidan boshqa); fayl hajmiga qarab hisoblanadi, "
            "bo'laklar soni 10 000 dan oshmaydi"
        )
    )
    part_urls = serializers.ListField(
        child=serializers.CharField(), help_text="direct: har bo'lak uchun imzolangan PUT URL"
    )
    expires_in = serializers.IntegerField()


class PdfUploadPartSerializer(serializers.Serializer):
    part_number = serializers.IntegerField(min_value=1, max_value=10000)
    etag = serializers.CharField(max_length=1024)


class PdfUploadCompleteSerializer(serializers.Serializer):
    parts = PdfUploadPartSerializer(many=True, max_length=10000)
    filename = serializers.CharField(
        max_length=255,
        required=False,
        allow_blank=True,
        help_text="Prezentatsiya uchun: asl fayl nomi (ko'rsatish uchun)",
    )


class PdfUploadFileSerializer(serializers.Serializer):
    file = serializers.FileField()


# --- Ochiq ---


class PdfBookSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    slug = serializers.SlugField()
    title = LocalizedField()
    grade = serializers.IntegerField()
    subject = serializers.SlugField(source="subject.slug")
    subject_title = LocalizedField(source="subject.title")
    subject_group = serializers.CharField(source="subject.group")
    page_count = serializers.IntegerField()
    size_bytes = serializers.IntegerField()
    cover = serializers.FileField(source="public_cover", use_url=True, allow_null=True)
    cover_small = serializers.FileField(
        source="public_cover_small",
        use_url=True,
        allow_null=True,
        help_text="300px WebP (ro'yxat kartalari); null bo'lsa `cover` ishlatiladi",
    )
    language = serializers.CharField()
    kind = serializers.ChoiceField(choices=BookKind.choices, help_text="Kitob yoki daftar")
    published_year = serializers.IntegerField(allow_null=True, help_text="Nashr yili")
    unverified = serializers.SerializerMethodField()
    published_at = serializers.DateTimeField(allow_null=True)
    has_map = serializers.SerializerMethodField(
        help_text="Ro'yxatda: mundarijasi bor kitob (xarita ochiladi)"
    )

    def get_unverified(self, book) -> bool:
        return book.status != "published"

    def get_has_map(self, book) -> bool:
        return getattr(book, "has_map", False)


class PublicChapterLeafSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    title = serializers.CharField()
    page = serializers.IntegerField()
    slides = SlidesPublicSerializer(allow_null=True)


class PublicChapterSerializer(PublicChapterLeafSerializer):
    children = PublicChapterLeafSerializer(many=True)


class PdfBookDetailSerializer(PdfBookSerializer):
    description = serializers.CharField()
    cover_large = serializers.FileField(
        source="public_cover_large",
        use_url=True,
        allow_null=True,
        help_text="600px WebP (kitob sahifasi); null bo'lsa `cover` ishlatiladi",
    )
    has_text_layer = serializers.BooleanField(
        allow_null=True,
        help_text="false — matn qatlami yo'q (skan), qidiruv ishlamaydi; null — noma'lum",
    )
    chapters = PublicChapterSerializer(source="chapter_tree", many=True)
    page_images = serializers.SerializerMethodField(
        help_text="Tayyor bet rasmlari; null — o'qish PDF orqali"
    )

    @extend_schema_field(PageImagesSerializer(allow_null=True))
    def get_page_images(self, book) -> dict | None:
        return page_images.public_info(book)


class PagesQueuedSerializer(serializers.Serializer):
    queued = serializers.IntegerField()


class ChapterHitBookSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    slug = serializers.SlugField()
    grade = serializers.IntegerField()
    title = LocalizedField()


class ChapterHitSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    title = serializers.CharField()
    page = serializers.IntegerField()
    book = ChapterHitBookSerializer()


class PdfDownloadSerializer(serializers.Serializer):
    url = serializers.CharField(help_text="Qisqa muddatli URL; `Content-Disposition: attachment`")
    filename = serializers.CharField(help_text="Tavsiya etilgan fayl nomi")
    expires_in = serializers.IntegerField()


class PdfFileUrlSerializer(serializers.Serializer):
    url = serializers.CharField(help_text="Qisqa muddatli URL (S3: imzolangan; dev: backend yo'li)")
    expires_in = serializers.IntegerField()


class BookMapItemSerializer(serializers.Serializer):
    chapter_id = serializers.UUIDField()
    image = serializers.CharField(allow_null=True, help_text="Karta foni (ommaviy URL)")
    has_game = serializers.BooleanField()
    has_presentation = serializers.BooleanField()
    test_available = serializers.BooleanField()


class BookMapSerializer(serializers.Serializer):
    items = BookMapItemSerializer(many=True)
