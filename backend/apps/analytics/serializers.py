from rest_framework import serializers

from apps.content.serializers import LocalizedField

from . import dashboard, overview


class StatEventSerializer(serializers.Serializer):
    kind = serializers.ChoiceField(choices=["open", "page"])
    page = serializers.IntegerField(required=False, min_value=1, max_value=100000)

    def validate(self, attrs):
        if attrs["kind"] == "page" and "page" not in attrs:
            raise serializers.ValidationError({"page": ["required"]})
        return attrs


class StatTotalsSerializer(serializers.Serializer):
    opens = serializers.IntegerField()
    downloads = serializers.IntegerField()


class StatBookSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    slug = serializers.CharField()
    grade = serializers.IntegerField()
    title = LocalizedField()
    opens = serializers.IntegerField()
    downloads = serializers.IntegerField()


class StatDaySerializer(serializers.Serializer):
    day = serializers.DateField()
    opens = serializers.IntegerField()
    downloads = serializers.IntegerField()


class StatPageSerializer(serializers.Serializer):
    book_id = serializers.UUIDField()
    slug = serializers.CharField()
    grade = serializers.IntegerField()
    title = LocalizedField()
    page = serializers.IntegerField()
    views = serializers.IntegerField()


class StatsSummarySerializer(serializers.Serializer):
    days = serializers.IntegerField()
    totals = StatTotalsSerializer()
    books = StatBookSerializer(many=True)
    daily = StatDaySerializer(many=True)
    top_pages = StatPageSerializer(many=True)


# --- «Kitoblar → Analitika» (`GET admin/stats/dashboard/`) ---


class BooksDashboardTotalsSerializer(serializers.Serializer):
    textbooks = serializers.IntegerField()
    published = serializers.IntegerField(help_text="Saytda ko'rinadi (nashr + fayl)")
    draft = serializers.IntegerField()
    pages = serializers.IntegerField(help_text="Saytdagi darsliklar betlari")
    problems = serializers.IntegerField(help_text="Fayl/mundarija/matn qatlami yo'q yoki qoralama")
    opens = serializers.IntegerField()
    downloads = serializers.IntegerField()
    all_time_downloads = serializers.IntegerField()
    page_views = serializers.IntegerField()
    readers = serializers.IntegerField(help_text="Davrda o'qigan (kirgan) o'quvchilar")
    finished = serializers.IntegerField(help_text="Davrda oxirigacha o'qilgan kitoblar")
    bookmarks = serializers.IntegerField()
    never_opened = serializers.IntegerField()


class BooksDashboardDaySerializer(serializers.Serializer):
    day = serializers.DateField()
    opens = serializers.IntegerField()
    downloads = serializers.IntegerField()


class BooksDashboardGradeSerializer(serializers.Serializer):
    grade = serializers.IntegerField()
    books = serializers.IntegerField()
    published = serializers.IntegerField()
    opens = serializers.IntegerField()


class BooksDashboardSubjectSerializer(serializers.Serializer):
    slug = serializers.CharField()
    title = LocalizedField()
    books = serializers.IntegerField()
    opens = serializers.IntegerField()
    downloads = serializers.IntegerField()


class BooksDashboardBookSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    slug = serializers.CharField()
    title = LocalizedField()
    grade = serializers.IntegerField()
    subject_title = LocalizedField()
    status = serializers.CharField()


class BooksDashboardTopBookSerializer(BooksDashboardBookSerializer):
    opens = serializers.IntegerField()
    downloads = serializers.IntegerField()
    readers = serializers.IntegerField()
    finished = serializers.IntegerField()


class BooksDashboardPageSerializer(BooksDashboardBookSerializer):
    page = serializers.IntegerField()
    views = serializers.IntegerField()


class BooksDashboardAttentionSerializer(BooksDashboardBookSerializer):
    problems = serializers.ListField(child=serializers.ChoiceField(choices=dashboard.PROBLEMS))


class BooksCoverageSubjectSerializer(serializers.Serializer):
    slug = serializers.CharField()
    title = LocalizedField()
    books = serializers.IntegerField()
    published = serializers.IntegerField()


class BooksCoverageGradeSerializer(serializers.Serializer):
    grade = serializers.IntegerField()
    expected = serializers.IntegerField(help_text="Shu sinfga belgilangan fanlar")
    covered = serializers.IntegerField(help_text="Saytda darsligi bor fanlar")
    subjects = BooksCoverageSubjectSerializer(many=True)


class LibraryTypeStatSerializer(serializers.Serializer):
    id = serializers.UUIDField(allow_null=True)
    name = LocalizedField(allow_null=True)
    books = serializers.IntegerField()
    published = serializers.IntegerField()


class LibraryLanguageStatSerializer(serializers.Serializer):
    language = serializers.CharField()
    books = serializers.IntegerField()


class LibraryTopBookSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    title = serializers.CharField()
    author = serializers.CharField()
    readers = serializers.IntegerField()


class LibraryDashboardSerializer(serializers.Serializer):
    total = serializers.IntegerField()
    published = serializers.IntegerField()
    readers = serializers.IntegerField()
    bookmarks = serializers.IntegerField()
    by_type = LibraryTypeStatSerializer(many=True)
    by_language = LibraryLanguageStatSerializer(many=True)
    top = LibraryTopBookSerializer(many=True)


class BooksDashboardSerializer(serializers.Serializer):
    days = serializers.IntegerField()
    totals = BooksDashboardTotalsSerializer()
    daily = BooksDashboardDaySerializer(many=True)
    by_grade = BooksDashboardGradeSerializer(many=True)
    by_subject = BooksDashboardSubjectSerializer(many=True)
    top_books = BooksDashboardTopBookSerializer(many=True)
    top_pages = BooksDashboardPageSerializer(many=True)
    attention = BooksDashboardAttentionSerializer(many=True)
    coverage = BooksCoverageGradeSerializer(many=True)
    library = LibraryDashboardSerializer()


# --- Admin bosh sahifasi (`GET admin/dashboard/overview/`) ---


class OverviewTotalsSerializer(serializers.Serializer):
    users = serializers.IntegerField()
    students = serializers.IntegerField()
    teachers = serializers.IntegerField()
    staff = serializers.IntegerField()
    active_learners = serializers.IntegerField(
        help_text="Davrda o'qigan, taqdimot ko'rgan yoki o'ynagan"
    )
    subjects = serializers.IntegerField()
    questions = serializers.IntegerField(help_text="Faol o'yin savollari")
    page_views = serializers.IntegerField()
    new_messages = serializers.IntegerField()


class OverviewActivitySerializer(serializers.Serializer):
    book_opens = serializers.IntegerField()
    deck_opens = serializers.IntegerField()
    game_sessions = serializers.IntegerField()
    downloads = serializers.IntegerField()
    signups = serializers.IntegerField()


class OverviewDaySerializer(OverviewActivitySerializer):
    day = serializers.DateField()


class OverviewContentSerializer(serializers.Serializer):
    key = serializers.ChoiceField(choices=overview.SECTIONS)
    total = serializers.IntegerField()
    ready = serializers.IntegerField(help_text="Saytda tayyor")
    problems = serializers.IntegerField(help_text="Saytda bor, lekin chala yoki xatoli")
    draft = serializers.IntegerField(help_text="Qoralama / yashirin / tayyor emas")


class OverviewSubjectSerializer(serializers.Serializer):
    slug = serializers.CharField()
    title = LocalizedField(allow_null=True)
    book_opens = serializers.IntegerField()
    deck_opens = serializers.IntegerField()
    game_sessions = serializers.IntegerField()
    total = serializers.IntegerField()


class AdminOverviewSerializer(serializers.Serializer):
    days = serializers.IntegerField()
    totals = OverviewTotalsSerializer()
    period = OverviewActivitySerializer()
    previous = OverviewActivitySerializer(help_text="Oldingi teng davr (o'zgarish foizi uchun)")
    daily = OverviewDaySerializer(many=True)
    content = OverviewContentSerializer(many=True)
    subjects = OverviewSubjectSerializer(many=True)
