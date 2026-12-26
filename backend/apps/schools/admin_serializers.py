from rest_framework import serializers

from .models import SCHOOL_NAME_MAX, SCHOOL_NUMBER_MAX, District, School
from .serializers import ProfileDistrictSerializer


def district_field(**kwargs):
    return serializers.PrimaryKeyRelatedField(
        queryset=District.objects.select_related("region"), **kwargs
    )


class AdminSchoolSerializer(serializers.ModelSerializer):
    district = ProfileDistrictSerializer(read_only=True)
    students = serializers.IntegerField(read_only=True, help_text="Bog'langan foydalanuvchilar")
    teachers = serializers.IntegerField(read_only=True, help_text="Ulardan o'qituvchilar")

    class Meta:
        model = School
        fields = ["id", "district", "number", "name", "students", "teachers"]


class SchoolWriteSerializer(serializers.Serializer):
    district = district_field()
    number = serializers.IntegerField(min_value=1, max_value=SCHOOL_NUMBER_MAX)
    name = serializers.CharField(max_length=SCHOOL_NAME_MAX, required=False, allow_blank=True)


class SchoolNameSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=SCHOOL_NAME_MAX, allow_blank=True)


class SchoolImportSerializer(serializers.Serializer):
    text = serializers.CharField(max_length=200_000)
    district = district_field(required=False, allow_null=True)
    dry_run = serializers.BooleanField(default=False)


class SchoolImportErrorSerializer(serializers.Serializer):
    line = serializers.IntegerField()
    code = serializers.CharField()


class SchoolImportResultSerializer(serializers.Serializer):
    created = serializers.IntegerField()
    updated = serializers.IntegerField()
    errors = SchoolImportErrorSerializer(many=True)


class PendingSchoolSerializer(serializers.Serializer):
    district = ProfileDistrictSerializer()
    number = serializers.IntegerField()
    users = serializers.IntegerField()


class PendingDecisionSerializer(SchoolWriteSerializer):
    pass


class AffectedSerializer(serializers.Serializer):
    users = serializers.IntegerField()
