from django.contrib import admin

from .models import TeacherGame


@admin.register(TeacherGame)
class TeacherGameAdmin(admin.ModelAdmin):
    list_display = ["title", "teacher", "updated_at"]
