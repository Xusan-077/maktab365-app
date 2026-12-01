import pytest
from django.contrib.auth import get_user_model
from django.db import connection
from django.db.migrations.executor import MigrationExecutor

BEFORE = [("games", "0001_initial")]
AFTER = [("games", "0002_remove_coins_and_limits")]
COIN_TABLES = {"games_coinwallet", "games_cointransaction", "games_gameallowance"}


def migrate(target):
    executor = MigrationExecutor(connection)
    executor.migrate(target)
    return MigrationExecutor(connection).loader.project_state(target).apps


def tables():
    return set(connection.introspection.table_names())


@pytest.mark.django_db(transaction=True)
def test_remove_coins_migration_is_reversible():
    user = get_user_model().objects.create_user(email="m@example.com", password="x" * 12)
    apps = migrate(AFTER)
    session = apps.get_model("games", "GameSession").objects.create(user_id=user.pk, game_type="q")
    try:
        apps = migrate(BEFORE)
        assert tables() >= COIN_TABLES
        restored = apps.get_model("games", "GameSession").objects.get(pk=session.pk)
        assert restored.paid_with == "free"
        assert restored.coins_spent == 0
    finally:
        migrate(AFTER)
    assert not COIN_TABLES & tables()
    assert apps.get_model("games", "GameSession").objects.filter(pk=session.pk).exists()


TOPIC_BEFORE = [("games", "0002_remove_coins_and_limits")]
TOPIC_AFTER = [("games", "0003_gametopic")]


@pytest.mark.django_db(transaction=True)
def test_gametopic_migration_keeps_questions_and_sessions():
    from apps.content.models import PdfBookChapter
    from apps.content.tests.conftest import Catalog

    user = get_user_model().objects.create_user(email="t@example.com", password="x" * 12)
    catalog = Catalog()
    book = catalog.pdf_book(catalog.subject("algebra"), grade=9)
    used = PdfBookChapter.objects.create(book=book, title="Kvadrat", page=3)
    unused = PdfBookChapter.objects.create(book=book, title="Bo'sh", page=5)
    try:
        apps = migrate(TOPIC_BEFORE)
        Question = apps.get_model("games", "Question")
        q1 = Question.objects.create(topic_id=used.pk, text={"uz": "a"})
        q2 = Question.objects.create(topic_id=used.pk, text={"uz": "b"})
        session = apps.get_model("games", "GameSession").objects.create(
            user_id=user.pk, topic_id=used.pk, game_type="sirli-quti"
        )

        apps = migrate(TOPIC_AFTER)
        GameTopic = apps.get_model("games", "GameTopic")
        topic = GameTopic.objects.get(pk=used.pk)
        assert topic.chapter_id == used.pk
        assert not GameTopic.objects.filter(pk=unused.pk).exists()
        Question = apps.get_model("games", "Question")
        assert set(Question.objects.filter(topic_id=topic.pk).values_list("pk", flat=True)) == {
            q1.pk,
            q2.pk,
        }
        assert apps.get_model("games", "GameSession").objects.get(pk=session.pk).topic_id == used.pk

        apps = migrate(TOPIC_BEFORE)
        assert apps.get_model("games", "Question").objects.get(pk=q1.pk).topic_id == used.pk
    finally:
        migrate([("games", "0003_gametopic")])
