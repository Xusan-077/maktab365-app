from django.db import migrations


def backfill(apps, schema_editor):
    """XP tarixi mavjud yozuvlardan; xatolar ro'yxati — oxirgi javobi xato savollardan."""
    QuestionProgress = apps.get_model("learning", "QuestionProgress")
    QuizAnswer = apps.get_model("learning", "QuizAnswer")
    XpEvent = apps.get_model("learning", "XpEvent")
    solved = QuestionProgress.objects.filter(xp__gt=0).values_list(
        "user_id", "xp", "solved_at", "updated_at"
    )
    XpEvent.objects.bulk_create(
        (
            XpEvent(user_id=user, amount=xp, created_at=solved_at or updated_at)
            for user, xp, solved_at, updated_at in solved.iterator()
        ),
        batch_size=1000,
    )
    # Hali yechilmagan, xato javob berilgan savollar.
    for row in QuestionProgress.objects.filter(wrong_count__gt=0, solved_at__isnull=True):
        QuestionProgress.objects.filter(pk=row.pk).update(mistake_at=row.updated_at)
    # Oldin yechilgan, lekin keyingi testda xato qilingan savollar.
    latest = (
        QuizAnswer.objects.order_by("session__user_id", "question_id", "-created_at")
        .distinct("session__user_id", "question_id")
        .values_list("session__user_id", "question_id", "correct", "created_at")
    )
    for user, question, correct, created_at in latest.iterator():
        if not correct:
            QuestionProgress.objects.filter(user_id=user, question_id=question).update(
                mistake_at=created_at
            )


class Migration(migrations.Migration):
    dependencies = [("learning", "0013_xpevent_questionprogress_mistake_at_and_more")]

    operations = [migrations.RunPython(backfill, migrations.RunPython.noop)]
