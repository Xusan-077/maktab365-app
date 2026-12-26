from collections import Counter

from django.db import transaction
from django.db.models import Max
from django.utils.functional import cached_property
from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from apps.content.admin_serializers import LocalizedInput, StoredPathField
from apps.content.models import PdfBookChapter, Subject
from apps.content.serializers import LocalizedField
from apps.content.storage import covers_storage
from apps.core.fields import validate_localized_text

from .models import (
    OPTION_TEXT_MAX,
    OPTIONS_PER_QUESTION,
    QUESTION_TEXT_MAX,
    TOPIC_TITLE_MAX,
    Difficulty,
    Option,
    Question,
    TopicKind,
    option_set_errors,
)

IMPORT_MAX = 200


def _localized(limit: int):
    """`LocalizedInput` validatorlari: umumiy qoida (uz majburiy) + har til matni uzunligi.
    (`validators=` berilsa DRF `default_validators` ni almashtiradi — shuning uchun ikkalasi.)"""

    def max_length(value: dict):
        if any(len(text) > limit for text in value.values()):
            raise serializers.ValidationError("text_too_long")

    return [validate_localized_text, max_length]


class OptionAdminSerializer(serializers.ModelSerializer):
    text = LocalizedInput(validators=_localized(OPTION_TEXT_MAX))

    class Meta:
        model = Option
        fields = ["id", "text", "is_correct", "order"]
        read_only_fields = ["id", "order"]


class QuestionInputMixin(serializers.Serializer):
    """Savol + aniq 4 variant (tartib A..D ro'yxat tartibidan), aniq 1 to'g'ri javob."""

    text = LocalizedInput(validators=_localized(QUESTION_TEXT_MAX))
    # Berilmasa model default'i (`medium`); `default=` PATCH sxemasida maydonni majburiy qiladi.
    difficulty = serializers.ChoiceField(choices=Difficulty.choices, required=False)
    options = OptionAdminSerializer(many=True)

    def validate_options(self, value):
        if errors := option_set_errors(value):
            raise serializers.ValidationError(errors)
        return value


class QuestionAdminSerializer(QuestionInputMixin, serializers.ModelSerializer):
    image = StoredPathField("images", storage=covers_storage, required=False)
    image_url = serializers.FileField(source="image", use_url=True, read_only=True, allow_null=True)

    class Meta:
        model = Question
        fields = [
            "id",
            "topic",
            "text",
            "image",
            "image_url",
            "difficulty",
            "order",
            "is_active",
            "options",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "topic", "order", "created_at", "updated_at"]

    def to_representation(self, question):
        data = super().to_representation(question)
        if not question.image:
            data["image_url"] = None
        return data

    @transaction.atomic
    def create(self, validated_data):
        options = validated_data.pop("options")
        topic = self.context["topic"]
        last = topic.questions.aggregate(last=Max("order"))["last"]
        question = Question.objects.create(
            topic=topic, order=0 if last is None else last + 1, **validated_data
        )
        write_options(question, options)
        return question

    @transaction.atomic
    def update(self, question, validated_data):
        options = validated_data.pop("options", None)
        for field, value in validated_data.items():
            setattr(question, field, value)
        question.save()
        if options is not None:
            write_options(question, options)
        return question


def match_import(topic, items: list[dict]) -> list[Question | None]:
    """Har element uchun mavzudagi mavjud savol (yo'q — `None`); bitta savol bir marta olinadi."""
    existing = {q.pk: q for q in topic.questions.order_by("order", "created_at")}
    matched: list[Question | None] = [existing.pop(item.get("id"), None) for item in items]
    by_text: dict[str, list[Question]] = {}
    for question in existing.values():
        by_text.setdefault(question.text.get("uz", ""), []).append(question)
    for index, item in enumerate(items):
        if matched[index] is None and (same := by_text.get(item["text"]["uz"])):
            matched[index] = same.pop(0)
    return matched


def write_import(topic, items: list[dict], matched: list[Question | None]) -> None:
    """Mavjudlari joyida yangilanadi (tartib va rasm saqlanadi), yangilari oxiriga qo'shiladi.
    Faylda yo'q savollar o'chirilmaydi."""
    last = topic.questions.aggregate(last=Max("order"))["last"]
    order = 0 if last is None else last + 1
    for item, question in zip(items, matched, strict=True):
        fields = {key: value for key, value in item.items() if key not in ("id", "options")}
        if question is None:
            question = Question.objects.create(topic=topic, order=order, **fields)
            order += 1
        else:
            for field, value in fields.items():
                setattr(question, field, value)
            question.save()
        write_options(question, item["options"])


def write_options(question: Question, options: list[dict]) -> None:
    """4 variantni joyida yozadi (A..D tartibi bo'yicha; id'lar saqlanadi)."""
    # Avval to'g'ri belgisini olib tashlaymiz: "bitta to'g'ri" cheklovi oraliq holatda buzilmasin.
    question.options.update(is_correct=False)
    existing = {option.order: option for option in question.options.all()}
    for order, data in enumerate(options):
        option = existing.get(order) or Option(question=question, order=order)
        option.text = data["text"]
        option.is_correct = data["is_correct"]
        option.save()
    question.options.filter(order__gte=OPTIONS_PER_QUESTION).delete()


class QuestionImportItemSerializer(QuestionInputMixin):
    # Mavjud savol: `id` bo'yicha, bo'lmasa `text.uz` aynan mos kelsa — yangilanadi (ID saqlanadi).
    id = serializers.UUIDField(required=False)
    is_active = serializers.BooleanField(required=False)


class QuestionImportRequestSerializer(serializers.Serializer):
    questions = QuestionImportItemSerializer(many=True, allow_empty=False, max_length=IMPORT_MAX)
    # `true` — faqat tekshiradi (oldindan ko'rish), hech narsa saqlanmaydi.
    dry_run = serializers.BooleanField(default=False)


class QuestionImportResultSerializer(serializers.Serializer):
    created = serializers.IntegerField()
    updated = serializers.IntegerField()
    dry_run = serializers.BooleanField()


class QuestionReorderRequestSerializer(serializers.Serializer):
    ids = serializers.ListField(child=serializers.UUIDField(), allow_empty=True)


# --- O'yin mavzulari ---


def chapter_positions(book_ids) -> dict:
    """Bo'lim id → mundarijadagi tartib raqami: "2" (bob) yoki "2.1" (bob ichidagi bo'lim)."""
    rows = list(
        PdfBookChapter.objects.filter(book_id__in=book_ids)
        .order_by("order", "page")
        .values_list("pk", "book_id", "parent_id")
    )
    counters: Counter = Counter()
    number = {}
    for pk, *group in rows:
        counters[tuple(group)] += 1
        number[pk] = counters[tuple(group)]
    top = {pk for pk, _, parent_id in rows if parent_id is None}
    return {
        pk: str(number[pk]) if parent_id is None else f"{number[parent_id]}.{number[pk]}"
        for pk, _, parent_id in rows
        if parent_id is None or parent_id in top
    }


class AdminSubjectRefSerializer(serializers.Serializer):
    slug = serializers.SlugField()
    title = LocalizedField()


class AdminTextbookRefSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    title = LocalizedField()


class GameTopicAdminSerializer(serializers.Serializer):
    """Javob shakli. Darslik mavzusida nom, sinf, fan — darslikdan (faqat o'qish)."""

    id = serializers.UUIDField()
    kind = serializers.ChoiceField(choices=TopicKind.choices)
    title = serializers.CharField(source="display_title")
    grade = serializers.IntegerField(source="display_grade")
    subject = serializers.SerializerMethodField()
    textbook = serializers.SerializerMethodField()
    chapter_id = serializers.UUIDField(allow_null=True)
    chapter_position = serializers.SerializerMethodField()
    page = serializers.SerializerMethodField()
    is_active = serializers.BooleanField()
    question_count = serializers.IntegerField()
    active_question_count = serializers.IntegerField()
    playable = serializers.BooleanField()
    created_at = serializers.DateTimeField()
    updated_at = serializers.DateTimeField()

    @extend_schema_field(AdminSubjectRefSerializer(allow_null=True))
    def get_subject(self, topic):
        subject = topic.display_subject
        return {"slug": subject.slug, "title": subject.title} if subject else None

    @extend_schema_field(AdminTextbookRefSerializer(allow_null=True))
    def get_textbook(self, topic):
        book = topic.book
        return {"id": book.pk, "title": book.title} if book else None

    @extend_schema_field(serializers.CharField(allow_null=True))
    def get_chapter_position(self, topic):
        return self._chapter_positions.get(topic.chapter_id, "") if topic.chapter_id else None

    @cached_property
    def _chapter_positions(self) -> dict:
        """Butun ro'yxat uchun bitta so'rov."""
        topics = self.parent.instance if self.parent else [self.instance]
        return chapter_positions({topic.book.pk for topic in topics if topic.chapter_id})

    @extend_schema_field(serializers.IntegerField(allow_null=True))
    def get_page(self, topic):
        return topic.chapter.page if topic.chapter_id else None


class FreeTopicFields(serializers.Serializer):
    title = serializers.CharField(max_length=TOPIC_TITLE_MAX, required=False)
    grade = serializers.IntegerField(min_value=1, max_value=11, required=False)
    subject = serializers.SlugRelatedField(
        slug_field="slug",
        queryset=Subject.objects.all(),
        required=False,
        allow_null=True,
    )


class GameTopicCreateSerializer(FreeTopicFields):
    """Erkin mavzu: `{title, grade, subject?}`; darslik mavzusi: `{chapter_id}`."""

    chapter_id = serializers.PrimaryKeyRelatedField(
        queryset=PdfBookChapter.objects.all(), required=False, source="chapter"
    )

    def validate(self, attrs):
        if attrs.get("chapter"):
            return {"chapter": attrs["chapter"]}
        errors = {
            field: ["required"] for field in ("title", "grade") if attrs.get(field) in (None, "")
        }
        if errors:
            raise serializers.ValidationError(errors)
        return attrs


class GameTopicUpdateSerializer(FreeTopicFields):
    is_active = serializers.BooleanField(required=False)


# --- Dashboard (`GET admin/games/dashboard/`) ---


class GameDashboardTotalsSerializer(serializers.Serializer):
    sessions = serializers.IntegerField()
    finished = serializers.IntegerField()
    players = serializers.IntegerField()
    avg_duration_seconds = serializers.IntegerField(allow_null=True)
    topics = serializers.IntegerField()
    playable_topics = serializers.IntegerField()
    questions = serializers.IntegerField()
    active_questions = serializers.IntegerField()
    incomplete_questions = serializers.IntegerField()


class GameDashboardDaySerializer(serializers.Serializer):
    day = serializers.DateField()
    sessions = serializers.IntegerField()
    finished = serializers.IntegerField()


class GameDashboardGameSerializer(serializers.Serializer):
    game_type = serializers.CharField()
    sessions = serializers.IntegerField()


class GameDashboardSubjectSerializer(serializers.Serializer):
    slug = serializers.CharField(allow_null=True)
    title = LocalizedField(allow_null=True)
    sessions = serializers.IntegerField()


class GameDashboardGradeSerializer(serializers.Serializer):
    grade = serializers.IntegerField()
    sessions = serializers.IntegerField()


class GameDashboardTopTopicSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    title = serializers.CharField()
    grade = serializers.IntegerField(allow_null=True)
    subject = LocalizedField(allow_null=True)
    sessions = serializers.IntegerField()


class GameDashboardCoverageTopicSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    title = serializers.CharField()
    kind = serializers.ChoiceField(choices=TopicKind.choices)
    level = serializers.IntegerField(
        help_text="Mundarijadagi daraja: 0 — bob, 1 — bob ichidagi bo'lim"
    )
    has_topic = serializers.BooleanField(
        help_text="O'yin mavzusi yaratilganmi (yo'q bo'lsa — id darslik bo'limi id'si)"
    )
    page = serializers.IntegerField(
        allow_null=True, help_text="Mavzuning darslikdagi birinchi beti (erkin mavzuda null)"
    )
    end_page = serializers.IntegerField(
        allow_null=True, help_text="Mavzuning oxirgi beti (keyingi mavzudan oldingi bet)"
    )
    questions = serializers.IntegerField()
    active_questions = serializers.IntegerField()
    incomplete_questions = serializers.IntegerField()
    playable = serializers.BooleanField()
    sessions = serializers.IntegerField()


class GameDashboardCoverageBookSerializer(serializers.Serializer):
    id = serializers.UUIDField(allow_null=True)
    title = LocalizedField(allow_null=True)
    subject = LocalizedField(allow_null=True)
    chapters = serializers.IntegerField(help_text="Darslikdagi mavzular (mundarija bo'limlari)")
    covered_chapters = serializers.IntegerField(help_text="O'yin savollari bor mavzular")
    topics = serializers.IntegerField()
    playable_topics = serializers.IntegerField()
    problem_topics = serializers.IntegerField(
        help_text="O'ynalmaydigan yoki to'liq bo'lmagan savoli bor mavzular"
    )
    questions = serializers.IntegerField()
    incomplete_questions = serializers.IntegerField()
    sessions = serializers.IntegerField()


class GameDashboardCoverageGradeSerializer(serializers.Serializer):
    grade = serializers.IntegerField()
    books = GameDashboardCoverageBookSerializer(many=True)


class GameDashboardCoverageTopicsQuerySerializer(serializers.Serializer):
    days = serializers.ChoiceField(choices=[7, 30, 90], required=False, default=30)
    grade = serializers.IntegerField(min_value=1, max_value=11)
    book = serializers.UUIDField(required=False, allow_null=True, default=None)


class GameDashboardSerializer(serializers.Serializer):
    days = serializers.IntegerField()
    min_questions = serializers.IntegerField()
    totals = GameDashboardTotalsSerializer()
    daily = GameDashboardDaySerializer(many=True)
    by_game = GameDashboardGameSerializer(many=True)
    by_subject = GameDashboardSubjectSerializer(many=True)
    by_grade = GameDashboardGradeSerializer(many=True)
    top_topics = GameDashboardTopTopicSerializer(many=True)
    coverage = GameDashboardCoverageGradeSerializer(many=True)
