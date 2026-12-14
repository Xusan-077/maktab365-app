from rest_framework import serializers

from apps.content.serializers import LocalizedField

from .models import District, DistrictKind, Region, School


class NamedPlaceSerializer(serializers.Serializer):
    code = serializers.IntegerField()
    name = LocalizedField()


class DistrictSerializer(NamedPlaceSerializer):
    kind = serializers.ChoiceField(choices=DistrictKind.choices)


class RegionSerializer(serializers.ModelSerializer):
    name = LocalizedField()
    districts = DistrictSerializer(many=True)

    class Meta:
        model = Region
        fields = ["code", "name", "districts"]


class SchoolSerializer(serializers.ModelSerializer):
    class Meta:
        model = School
        fields = ["id", "number", "name"]


class ProfileDistrictSerializer(serializers.ModelSerializer):
    name = LocalizedField()
    region = NamedPlaceSerializer()

    class Meta:
        model = District
        fields = ["code", "name", "region"]
