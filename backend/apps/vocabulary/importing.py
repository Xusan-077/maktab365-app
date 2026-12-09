"""CSV / Excel import va eksport. Ustunlar: `word, translation, level, part_of_speech, hint`."""

import csv
import io
import zipfile
from dataclasses import dataclass

from django.utils import timezone
from openpyxl import Workbook, load_workbook
from openpyxl.utils.exceptions import InvalidFileException
from rest_framework import serializers

from . import words
from .models import HINT_MAX, POS_MAX, TRANSLATION_MAX, WORD_MAX, Level, VocabularyWord

COLUMNS = ("word", "translation", "level", "part_of_speech", "hint")
LIMITS = {
    "word": WORD_MAX,
    "translation": TRANSLATION_MAX,
    "part_of_speech": POS_MAX,
    "hint": HINT_MAX,
}
MAX_FILE_BYTES = 2 * 1024 * 1024
MAX_ROWS = 5000
REPORT_LIMIT = 200
BATCH = 500
# Excel bunday boshlangan katakni formula deb bajaradi (CSV injection).
_FORMULA_PREFIXES = ("=", "+", "@", "\t", "\r")

SAMPLE_ROWS = [
    ("apple", "olma", "A1", "noun", "I eat an apple."),
    ("run", "yugurmoq", "A1", "verb", ""),
    ("ice-cream", "muzqaymoq", "A2", "noun", ""),
]


def _fail(code: str):
    raise serializers.ValidationError({"file": [code]})


def _unescape(value: str) -> str:
    """Eksportda formulaga qarshi qo'yilgan `'` importda olib tashlanadi."""
    if value.startswith("'") and value[1:].startswith(_FORMULA_PREFIXES):
        return value[1:]
    return value


def _read_csv(data: bytes) -> list[list[str]]:
    for encoding in ("utf-8-sig", "cp1251"):
        try:
            text = data.decode(encoding)
            break
        except UnicodeDecodeError:
            continue
    else:
        _fail("invalid_file")
    head = text.split("\n", 1)[0]
    # Excel uz/ru lokalida ajratuvchi `;`.
    delimiter = max((",", ";", "\t"), key=head.count)
    try:
        return list(csv.reader(io.StringIO(text, newline=""), delimiter=delimiter))
    except csv.Error:
        _fail("invalid_file")


def _read_xlsx(data: bytes) -> list[list[str]]:
    try:
        book = load_workbook(io.BytesIO(data), read_only=True, data_only=True)
        rows = []
        for row in book.worksheets[0].iter_rows(values_only=True):
            rows.append(["" if cell is None else str(cell) for cell in row])
            if len(rows) > MAX_ROWS + 1:
                break
        book.close()
    except (InvalidFileException, zipfile.BadZipFile, KeyError, IndexError, ValueError, OSError):
        _fail("invalid_file")
    return rows


def read_rows(file) -> list[tuple[int, dict]]:
    """Fayl → `[(qator raqami, {ustun: qiymat})]`; bo'sh qatorlar tashlanadi."""
    if file.size > MAX_FILE_BYTES:
        _fail("file_too_large")
    data = file.read()
    table = _read_xlsx(data) if data.startswith(b"PK") else _read_csv(data)
    lines = [
        (number, [_unescape(cell.strip()) for cell in row])
        for number, row in enumerate(table, start=1)
        if any(cell.strip() for cell in row)
    ]
    if not lines:
        _fail("empty")

    names = [cell.lower() for cell in lines[0][1]]
    if "word" in names:
        if not {"word", "translation", "level"} <= set(names):
            _fail("missing_columns")
        lines = lines[1:]
    else:
        names = list(COLUMNS)
    if not lines:
        _fail("empty")
    if len(lines) > MAX_ROWS:
        _fail("too_many_rows")
    return [(number, dict(zip(names, cells, strict=False))) for number, cells in lines]


@dataclass
class Parsed:
    line: int
    values: dict
    key: str


def _row_errors(values: dict, language: str) -> list[str]:
    errors = []
    if not values["word"]:
        errors.append("word_required")
    elif not words.letter_positions(values["word"]):
        errors.append("word_invalid")
    if not values["translation"]:
        errors.append("translation_required")
    if values["level"] not in Level.values:
        errors.append("level_invalid")
    if any(len(values[name]) > limit for name, limit in LIMITS.items()):
        errors.append("too_long")
    if values["language"] and values["language"] != language:
        errors.append("language_mismatch")
    return errors


def analyze(rows: list[tuple[int, dict]], language: str):
    """Qatorlarni yangi / bazada bor / fayl ichida takror / xato ga ajratadi."""
    valid: list[Parsed] = []
    invalid: list[dict] = []
    repeated: list[Parsed] = []
    seen: set[str] = set()
    for line, raw in rows:
        values = {name: (raw.get(name) or "").strip() for name in (*COLUMNS, "language")}
        values["word"] = words.clean(values["word"])
        values["level"] = values["level"].upper()
        values["language"] = values["language"].lower()
        if errors := _row_errors(values, language):
            invalid.append({"line": line, "word": values["word"][:WORD_MAX], "errors": errors})
            continue
        row = Parsed(line, values, words.normalize(values["word"]))
        if row.key in seen:
            repeated.append(row)
            continue
        seen.add(row.key)
        valid.append(row)

    existing = {
        word.word_key: word
        for word in VocabularyWord.objects.filter(
            language=language, word_key__in=[row.key for row in valid]
        )
    }
    new = [row for row in valid if row.key not in existing]
    known = [(row, existing[row.key]) for row in valid if row.key in existing]
    return new, known, repeated, invalid


def run_import(file, language: str, on_duplicate: str, dry_run: bool) -> dict:
    rows = read_rows(file)
    new, known, repeated, invalid = analyze(rows, language)
    result = {
        "dry_run": dry_run,
        "total": len(rows),
        "new": len(new),
        "duplicate": len(known) + len(repeated),
        "invalid": len(invalid),
        "created": 0,
        "updated": 0,
        "duplicate_words": [
            *(row.values["word"] for row, _ in known),
            *(row.values["word"] for row in repeated),
        ][:REPORT_LIMIT],
        "row_errors": invalid[:REPORT_LIMIT],
    }
    if dry_run:
        return result

    VocabularyWord.objects.bulk_create(
        [
            VocabularyWord(
                language=language,
                word_key=row.key,
                **{name: row.values[name] for name in COLUMNS},
            )
            for row in new
        ],
        batch_size=BATCH,
    )
    result["created"] = len(new)
    if on_duplicate == "update" and known:
        now = timezone.now()
        for row, word in known:
            word.word = row.values["word"]
            word.translation = row.values["translation"]
            word.level = row.values["level"]
            # Faylda bo'sh qoldirilgan ixtiyoriy maydon eskisini o'chirmaydi.
            for name in ("part_of_speech", "hint"):
                if row.values[name]:
                    setattr(word, name, row.values[name])
            word.updated_at = now
        VocabularyWord.objects.bulk_update(
            [word for _, word in known],
            ["word", "translation", "level", "part_of_speech", "hint", "updated_at"],
            batch_size=BATCH,
        )
        result["updated"] = len(known)
    return result


def _csv_safe(value: str) -> str:
    return f"'{value}" if value.startswith(_FORMULA_PREFIXES) else value


def to_csv(header: tuple[str, ...], rows) -> bytes:
    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow(header)
    writer.writerows([_csv_safe(cell) for cell in row] for row in rows)
    # BOM — Excel kirillni to'g'ri ochsin.
    return buffer.getvalue().encode("utf-8-sig")


def to_xlsx(header: tuple[str, ...], rows) -> bytes:
    book = Workbook()
    sheet = book.active
    sheet.append(header)
    for row in rows:
        sheet.append(row)
        for cell in sheet[sheet.max_row]:
            # `=...` formula emas, oddiy matn bo'lib qolsin.
            cell.data_type = "s"
    buffer = io.BytesIO()
    book.save(buffer)
    return buffer.getvalue()
