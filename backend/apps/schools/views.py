from drf_spectacular.utils import extend_schema
from rest_framework.exceptions import NotFound
from rest_framework.generics import ListAPIView
from rest_framework.permissions import AllowAny, IsAuthenticated

from .models import District, Region, School
from .serializers import RegionSerializer, SchoolSerializer

TAGS = ["schools"]


class RegionListView(ListAPIView):
    permission_classes = [AllowAny]
    serializer_class = RegionSerializer
    pagination_class = None
    filter_backends: list = []
    queryset = Region.objects.prefetch_related("districts")

    @extend_schema(operation_id="regions_list", tags=TAGS, summary="Viloyatlar va tumanlar")
    def get(self, request, *args, **kwargs):
        response = super().get(request, *args, **kwargs)
        response["Cache-Control"] = "public, max-age=3600"
        return response


class DistrictSchoolListView(ListAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = SchoolSerializer
    pagination_class = None
    filter_backends: list = []

    @extend_schema(operation_id="district_schools_list", tags=TAGS)
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return School.objects.none()
        district = self.kwargs["code"]
        if not District.objects.filter(pk=district).exists():
            raise NotFound("District not found.")
        return School.objects.filter(district_id=district).order_by("number")
