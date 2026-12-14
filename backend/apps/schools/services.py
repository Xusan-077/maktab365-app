"""Maktab qo'shish/import va ro'yxatda yo'q raqamlarni tasdiqlash.

Ro'yxatda yo'q maktab alohida yozuv emas: profilda `school_number` bor, `school` bo'sh.
Maktab paydo bo'lganda (qo'shish, import, tasdiqlash) shu profillar unga bog'lanadi.
"""

import re

from django.db import transaction
from django.db.models import Count

from apps.accounts.models import Profile

from .models import SCHOOL_NAME_MAX, SCHOOL_NUMBER_MAX, District, School

IMPORT_MAX_LINES = 2000
_DELIMITER = re.compile(r"[;,\t]")


def _pending():
    return Profile.objects.filter(
        school__isnull=True, school_number__isnull=False, district__isnull=False
    )


def attach_pending(school: School) -> int:
    return (
        _pending()
        .filter(district_id=school.district_id, school_number=school.number)
        .update(school=school, school_number=None)
    )


@transaction.atomic
def save_school(district: District, number: int, name: str = "") -> tuple[School, bool]:
    """Mavjud bo'lsa nomini yangilaydi (bo'sh nom eskisini o'chirmaydi)."""
    school, created = School.objects.get_or_create(
        district=district, number=number, defaults={"name": name}
    )
    if not created and name and school.name != name:
        school.name = name
        school.save(update_fields=["name", "updated_at"])
    attach_pending(school)
    return school, created


def pending_schools() -> list[dict]:
    rows = list(
        _pending()
        .values("district_id", "school_number")
        .annotate(users=Count("pk"))
        .order_by("district_id", "school_number")
    )
    districts = District.objects.select_related("region").in_bulk(
        {row["district_id"] for row in rows}
    )
    return [
        {
            "district": districts[row["district_id"]],
            "number": row["school_number"],
            "users": row["users"],
        }
        for row in rows
    ]


def reject_pending(district: District, number: int) -> int:
    """Raqam noto'g'ri: foydalanuvchidan keyingi kirishda qayta so'raladi (30 kunlik qulfsiz)."""
    return (
        _pending()
        .filter(district=district, school_number=number)
        .update(school_number=None, school_changed_at=None)
    )


def parse_line(line: str, district: District | None) -> tuple[int | None, int, str]:
    """`[tuman_kodi;]raqam[;nom]` → (tuman kodi, raqam, nom). Xato — `ValueError(kod)`."""
    parts = [part.strip() for part in _DELIMITER.split(line, maxsplit=2 if district is None else 1)]
    code = None
    if district is None:
        if len(parts) < 2 or not parts[0].isdecimal():
            raise ValueError("district_invalid")
        code, parts = int(parts[0]), parts[1:]
    if not parts[0].isdecimal() or not 1 <= int(parts[0]) <= SCHOOL_NUMBER_MAX:
        raise ValueError("number_invalid")
    name = parts[1] if len(parts) > 1 else ""
    if len(name) > SCHOOL_NAME_MAX:
        raise ValueError("name_too_long")
    return code, int(parts[0]), name


@transaction.atomic
def import_schools(text: str, district: District | None = None, *, dry_run: bool = False) -> dict:
    """Hammasi yoki hech biri: bitta xato qator bo'lsa ham hech narsa saqlanmaydi."""
    lines = [(i, row.strip()) for i, row in enumerate(text.splitlines(), 1) if row.strip()]
    if len(lines) > IMPORT_MAX_LINES:
        return {"created": 0, "updated": 0, "errors": [{"line": 0, "code": "too_many_lines"}]}
    districts = District.objects.in_bulk() if district is None else {}
    rows, errors = [], []
    for index, line in lines:
        try:
            code, number, name = parse_line(line, district)
            target = district or districts.get(code)
            if target is None:
                raise ValueError("district_invalid")
            rows.append((target, number, name))
        except ValueError as error:
            errors.append({"line": index, "code": str(error)})
    if errors:
        return {"created": 0, "updated": 0, "errors": errors}
    created = 0
    for target, number, name in rows:
        created += save_school(target, number, name)[1]
    if dry_run:
        transaction.set_rollback(True)
    return {"created": created, "updated": len(rows) - created, "errors": []}
