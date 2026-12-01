# Belgilar endi faqat foydalanuvchi qurilmasida saqlanadi.

from django.db import migrations


class Migration(migrations.Migration):
    dependencies = [
        ("learning", "0006_pdf_annotation"),
    ]

    operations = [
        migrations.DeleteModel(
            name="PdfAnnotation",
        ),
    ]
