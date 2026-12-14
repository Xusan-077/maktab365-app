import json
from pathlib import Path

from django.db import migrations

SEED = Path(__file__).resolve().parent.parent / "seeds" / "regions.json"


def seed(apps, schema_editor):
    """MHOBT kodi bo'yicha upsert: qayta ishga tushsa ham takror yozuv bo'lmaydi."""
    Region = apps.get_model("schools", "Region")
    District = apps.get_model("schools", "District")
    for region in json.loads(SEED.read_text(encoding="utf-8"))["regions"]:
        Region.objects.update_or_create(code=region["code"], defaults={"name": region["name"]})
        for district in region["districts"]:
            District.objects.update_or_create(
                code=district["code"],
                defaults={
                    "region_id": region["code"],
                    "kind": district["kind"],
                    "name": district["name"],
                },
            )


class Migration(migrations.Migration):
    dependencies = [("schools", "0001_initial")]

    operations = [migrations.RunPython(seed, migrations.RunPython.noop)]
