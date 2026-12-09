from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from . import services
from .models import PRESENTATIONS_PER_TEACHER_MAX, TITLE_MAX, TeacherPresentation


class TeacherPresentationSerializer(serializers.ModelSerializer):
    title = serializers.CharField(max_length=TITLE_MAX, trim_whitespace=True)
    pdf_url = serializers.SerializerMethodField()
    pdf_size = serializers.IntegerField(read_only=True)
    page_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = TeacherPresentation
        fields = ["id", "title", "pdf_url", "pdf_size", "page_count", "created_at", "updated_at"]
        read_only_fields = ["id", "created_at", "updated_at"]

    @extend_schema_field(serializers.CharField(allow_null=True))
    def get_pdf_url(self, item) -> str | None:
        if not item.pdf_file:
            return None
        url = item.pdf_file.url
        request = self.context.get("request")
        return request.build_absolute_uri(url) if request and url.startswith("/") else url

    def validate(self, attrs):
        user = self.context["request"].user
        if self.instance is None and services.own(user).count() >= PRESENTATIONS_PER_TEACHER_MAX:
            raise services.LimitReached()
        return attrs
