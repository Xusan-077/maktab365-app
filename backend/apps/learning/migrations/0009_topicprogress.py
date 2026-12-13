import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("content", "0019_merge_20261212_2154"),
        ("learning", "0008_topiccompletion"),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.RenameModel(old_name="TopicCompletion", new_name="TopicProgress"),
        migrations.AlterField(
            model_name="topicprogress",
            name="user",
            field=models.ForeignKey(
                on_delete=django.db.models.deletion.CASCADE,
                related_name="topic_progress",
                to=settings.AUTH_USER_MODEL,
            ),
        ),
        migrations.RenameField(
            model_name="topicprogress", old_name="completed_at", new_name="read_at"
        ),
        migrations.AlterField(
            model_name="topicprogress",
            name="read_at",
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name="topicprogress",
            name="best_score",
            field=models.PositiveSmallIntegerField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name="topicprogress",
            name="tested_at",
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.AddConstraint(
            model_name="topicprogress",
            constraint=models.CheckConstraint(
                condition=models.Q(("best_score__isnull", True), ("best_score__lte", 100), _connector="OR"),
                name="topic_progress_score_range",
            ),
        ),
    ]
