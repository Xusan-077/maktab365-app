from django.db import migrations


def backfill(apps, schema_editor):
    """Eski testdan o'tganlar (70%+) xaritada "o'tilgan" bo'lib qolsin: 1 yulduz."""
    TopicProgress = apps.get_model("learning", "TopicProgress")
    TopicProgress.objects.filter(best_score__gte=70, best_stars=0).update(best_stars=1)


class Migration(migrations.Migration):
    dependencies = [("learning", "0010_quiz_xp")]

    operations = [migrations.RunPython(backfill, migrations.RunPython.noop)]
