# Yozuvlar (eslatma, belgi, chizma) endi faqat foydalanuvchi qurilmasida saqlanadi.

from django.db import migrations


class Migration(migrations.Migration):
    dependencies = [
        ("books", "0008_pdf_annotations"),
    ]

    operations = [
        migrations.DeleteModel(name="PageAnnotation"),
        migrations.DeleteModel(name="PageNote"),
        migrations.DeleteModel(name="PdfPageAnnotation"),
        migrations.DeleteModel(name="PdfPageNote"),
    ]
