from django.contrib import admin

from .models import TeacherPresentation


@admin.register(TeacherPresentation)
class TeacherPresentationAdmin(admin.ModelAdmin):
    list_display = ["title", "teacher", "page_count", "updated_at"]
