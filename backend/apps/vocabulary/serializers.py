from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from apps.content.admin_serializers import StoredPathField
from apps.content.storage import covers_storage

from . import game, words
from .models import Language, Level, VocabularyWord

BULK_MAX = 1000


class WordAdminSerializer(serializers.ModelSerializer):
    image = StoredPathField("images", storage=covers_storage, required=False)
    image_url = serializers.SerializerMethodField()

    class Meta:
        model = VocabularyWord
        fields = [
            "id",
            "language",
            "word",
            "translation",
            "level",
            "part_of_speech",
            "hint",
            "image",
            "image_url",
            "is_active",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]
        # Unikallik `word_key` bo'yicha — `validate` da.
        validators = []

    @extend_schema_field(serializers.URLField(allow_null=True))
    def get_image_url(self, row):
        return row.image.url if row.image else None

    def validate_word(self, value):
        value = words.clean(value)
        if not words.letter_positions(value):
            raise serializers.ValidationError("word_invalid")
        return value

    def validate(self, attrs):
        language = attrs.get("language", getattr(self.instance, "language", None))
        word = attrs.get("word", getattr(self.instance, "word", ""))
        clash = VocabularyWord.objects.filter(language=language, word_key=words.normalize(word))
        if self.instance is not None:
            clash = clash.exclude(pk=self.instance.pk)
        if clash.exists():
            raise serializers.ValidationError({"word": ["duplicate"]})
        return attrs


class WordFilterSerializer(serializers.Serializer):
    language = serializers.ChoiceField(choices=Language.choices, required=False)
    level = serializers.ChoiceField(choices=Level.choices, required=False)
    q = serializers.CharField(required=False, allow_blank=True, max_length=100)
    active = serializers.BooleanField(required=False, allow_null=True, default=None)


class ExportQuerySerializer(WordFilterSerializer):
    kind = serializers.ChoiceField(choices=["csv", "xlsx"], default="csv")


class BulkActionSerializer(serializers.Serializer):
    ids = serializers.ListField(
        child=serializers.UUIDField(), allow_empty=False, max_length=BULK_MAX
    )
    action = serializers.ChoiceField(choices=["set_level", "activate", "deactivate", "delete"])
    level = serializers.ChoiceField(choices=Level.choices, required=False)

    def validate(self, attrs):
        if attrs["action"] == "set_level" and not attrs.get("level"):
            raise serializers.ValidationError({"level": ["required"]})
        return attrs


class BulkResultSerializer(serializers.Serializer):
    affected = serializers.IntegerField()


class ImportRequestSerializer(serializers.Serializer):
    file = serializers.FileField()
    language = serializers.ChoiceField(choices=Language.choices)
    on_duplicate = serializers.ChoiceField(choices=["skip", "update"], default="skip")
    dry_run = serializers.BooleanField(default=True)


class ImportRowErrorSerializer(serializers.Serializer):
    line = serializers.IntegerField()
    word = serializers.CharField(allow_blank=True)
    errors = serializers.ListField(child=serializers.CharField())


class ImportResultSerializer(serializers.Serializer):
    dry_run = serializers.BooleanField()
    total = serializers.IntegerField()
    new = serializers.IntegerField()
    duplicate = serializers.IntegerField()
    invalid = serializers.IntegerField()
    created = serializers.IntegerField()
    updated = serializers.IntegerField()
    duplicate_words = serializers.ListField(child=serializers.CharField())
    row_errors = ImportRowErrorSerializer(many=True)


class LevelCountSerializer(serializers.Serializer):
    language = serializers.ChoiceField(choices=Language.choices)
    level = serializers.ChoiceField(choices=Level.choices)
    total = serializers.IntegerField()
    active = serializers.IntegerField()


class LevelSummarySerializer(LevelCountSerializer):
    sets = serializers.IntegerField(help_text="30 talik to'plamlar soni.")


class SetQuerySerializer(serializers.Serializer):
    language = serializers.ChoiceField(choices=Language.choices)
    level = serializers.ChoiceField(choices=Level.choices)


class WordSetSerializer(serializers.Serializer):
    number = serializers.IntegerField()
    start = serializers.IntegerField()
    end = serializers.IntegerField()
    count = serializers.IntegerField()


class SetWordSerializer(serializers.ModelSerializer):
    class Meta:
        model = VocabularyWord
        fields = ["id", "word", "translation", "part_of_speech"]


class WordSetDetailSerializer(WordSetSerializer):
    words = SetWordSerializer(many=True)


class RoundQuerySerializer(serializers.Serializer):
    language = serializers.ChoiceField(choices=Language.choices)
    levels = serializers.CharField(help_text="Vergul bilan: `A1,A2`.")
    mode = serializers.ChoiceField(choices=list(game.ROUND_MODES), default=game.SCRAMBLE)
    count = serializers.ChoiceField(choices=list(game.COUNTS), default=game.COUNTS[0])

    sets = serializers.CharField(
        required=False,
        help_text="To'plam raqamlari (ko'pi bilan 2 ta): `2,3`. Daraja bitta bo'ladi.",
    )

    def validate_sets(self, value):
        try:
            numbers = sorted({int(item) for item in value.split(",") if item.strip()})
        except ValueError:
            numbers = []
        if not numbers or len(numbers) > game.MAX_SETS or numbers[0] < 1:
            raise serializers.ValidationError("invalid_sets")
        return numbers

    def validate(self, attrs):
        if attrs.get("sets") and len(attrs["levels"]) != 1:
            raise serializers.ValidationError({"levels": ["single_level_required"]})
        return attrs

    def validate_levels(self, value):
        levels = [item.strip() for item in value.split(",") if item.strip()]
        if not levels or any(item not in Level.values for item in levels):
            raise serializers.ValidationError("invalid_level")
        return levels


class PuzzleSerializer(serializers.Serializer):
    id = serializers.UUIDField(source="word_row.pk")
    word = serializers.CharField(source="word_row.word")
    translation = serializers.CharField(source="word_row.translation")
    level = serializers.ChoiceField(source="word_row.level", choices=Level.choices)
    part_of_speech = serializers.CharField(source="word_row.part_of_speech", allow_blank=True)
    hint = serializers.CharField(source="word_row.hint", allow_blank=True)
    image_url = serializers.SerializerMethodField()
    mode = serializers.ChoiceField(choices=[game.SCRAMBLE, game.MISSING])
    pattern = serializers.ListField(
        child=serializers.CharField(allow_null=True),
        help_text="So'zning har belgisi; `null` — to'ldiriladigan katak.",
    )
    tiles = serializers.ListField(child=serializers.CharField(), help_text="Aralash harflar.")
    options = serializers.ListField(
        child=serializers.CharField(),
        help_text="Tushib qolgan harf variantlari (har biri hamma bo'sh kataklarni to'ldiradi).",
    )
    accepted = serializers.ListField(child=serializers.CharField())

    @extend_schema_field(serializers.URLField(allow_null=True))
    def get_image_url(self, item):
        row = item["word_row"]
        return row.image.url if row.image else None


class RoundSerializer(serializers.Serializer):
    items = PuzzleSerializer(many=True)
