from math import ceil

from django.db.models import Count
from drf_spectacular.utils import extend_schema
from rest_framework.exceptions import NotFound
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.permissions import IsGamePlayer

from . import game, words
from .models import VocabularyWord
from .serializers import (
    LevelSummarySerializer,
    RoundQuerySerializer,
    RoundSerializer,
    SetQuerySerializer,
    WordSetDetailSerializer,
    WordSetSerializer,
)

TAG = ["vocabulary"]


class SummaryView(APIView):
    permission_classes = [IsGamePlayer]

    @extend_schema(
        operation_id="vocabulary_summary",
        tags=TAG,
        responses=LevelSummarySerializer(many=True),
        summary="Faol so'zlar soni: til va daraja bo'yicha (o'yin sozlamasi uchun)",
    )
    def get(self, request):
        rows = (
            VocabularyWord.objects.filter(is_active=True)
            .values("language", "level")
            .annotate(total=Count("pk"))
            .order_by("language", "level")
        )
        return Response(
            [
                {**row, "active": row["total"], "sets": ceil(row["total"] / words.SET_SIZE)}
                for row in rows
            ]
        )


def _set_chunks(request) -> list[list]:
    query = SetQuerySerializer(data=request.query_params)
    query.is_valid(raise_exception=True)
    return game.set_ids(**query.validated_data)


class SetListView(APIView):
    permission_classes = [IsGamePlayer]

    @extend_schema(
        operation_id="vocabulary_sets",
        tags=TAG,
        parameters=[SetQuerySerializer],
        responses=WordSetSerializer(many=True),
        summary="Til va darajadagi 30 talik to'plamlar",
    )
    def get(self, request):
        chunks = _set_chunks(request)
        return Response([game.set_info(number, ids) for number, ids in enumerate(chunks, 1)])


class SetDetailView(APIView):
    permission_classes = [IsGamePlayer]

    @extend_schema(
        operation_id="vocabulary_set",
        tags=TAG,
        parameters=[SetQuerySerializer],
        responses=WordSetDetailSerializer,
        summary="Bitta to'plamning so'zlari",
    )
    def get(self, request, number: int):
        chunks = _set_chunks(request)
        if not 1 <= number <= len(chunks):
            raise NotFound()
        ids = chunks[number - 1]
        data = {**game.set_info(number, ids), "words": game.set_words(ids)}
        return Response(WordSetDetailSerializer(data).data)


class RoundView(APIView):
    permission_classes = [IsGamePlayer]

    @extend_schema(
        operation_id="vocabulary_round",
        tags=TAG,
        parameters=[RoundQuerySerializer],
        responses=RoundSerializer,
        summary="Bitta o'yin uchun takrorlanmas topshiriqlar",
    )
    def get(self, request):
        query = RoundQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        items = game.build_round(**query.validated_data)
        response = Response(RoundSerializer({"items": items}).data)
        response["Cache-Control"] = "no-store"
        return response
