from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from . import services
from .models import Season, SeasonChoice, SiteSettings


class SiteSettingsSerializer(serializers.ModelSerializer):
    season = serializers.ChoiceField(choices=SeasonChoice.choices)
    effects_enabled = serializers.BooleanField()
    current_season = serializers.SerializerMethodField(
        help_text="Saytda ko'rinadigan mavsum (`auto` bo'lsa Toshkent oyi bo'yicha)"
    )

    class Meta:
        model = SiteSettings
        fields = ["season", "current_season", "effects_enabled"]

    @extend_schema_field(serializers.ChoiceField(choices=Season.choices))
    def get_current_season(self, site) -> str:
        return services.current_season(site).value
