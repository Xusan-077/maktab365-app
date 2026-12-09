from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("presentations", "0014_template_layout_autofill"),
    ]

    operations = [
        migrations.AddField(
            model_name="pptxtemplate",
            name="slide_backgrounds",
            field=models.JSONField(blank=True, default=dict),
        ),
    ]
