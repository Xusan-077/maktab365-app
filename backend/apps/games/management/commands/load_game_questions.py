"""O'yin savollarini JSON fayllardan yuklaydi (mezon: `OYIN_MEZONI.md`).

Fayl: {"chapter_id", "questions": [{"d": easy|medium|hard, "q", "a", "x": [3 ta xato], "izoh"}]}.
`a` — to'g'ri javob; A–D joyi shu yerda teng taqsimlanadi. `izoh` faqat faylda qoladi.
Mavzuning eski savollari bitta tranzaksiyada almashtiriladi; o'zgarmagan fayl qayta yozilmaydi.
"""

import json
import random
import re
from collections import Counter
from pathlib import Path

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from apps.content.models import PdfBookChapter
from apps.games.models import GameTopic, Option, Question

# Savollar soni -> qiyinlik tartibi (osondan qiyinga).
PLANS = {
    24: ["easy"] * 10 + ["medium"] * 10 + ["hard"] * 4,
    16: ["easy"] * 7 + ["medium"] * 6 + ["hard"] * 3,
}
QUESTION_MAX = 160
OPTION_MAX = 60
OPTION_MAX_WORDS = 6
BANNED = (
    "hammasi to'g'ri",
    "barchasi to'g'ri",
    "to'g'ri javob yo'q",
    "rasmda",
    "-betda",
    "mashqda",
)


def _norm(text: str) -> str:
    return " ".join(text.lower().replace("‘", "'").replace("’", "'").replace("ʻ", "'").split())


def _words(text: str) -> int:
    # «4 000 000» va harfsiz ifoda (56 ÷ 7 + 6) — bitta so'z.
    if not any(c.isalpha() for c in text):
        return 1
    return len(re.sub(r"(?<=\d) (?=\d{3})", "", text).split())


def _stands_out(answer: str, wrong: list[str]) -> bool:
    lengths = [len(item) for item in wrong]
    return len(answer) > max(lengths) * 1.3 + 4 or len(answer) * 1.3 + 4 < min(lengths)


def validate(data: dict) -> list[str]:
    questions = data.get("questions", [])
    plan = PLANS.get(len(questions))
    if plan is None:
        return [f"savollar soni {len(questions)} (24 yoki 16 bo'lishi kerak)"]
    errors = []
    if [item.get("d") for item in questions] != plan:
        errors.append("qiyinlik tartibi noto'g'ri")
    if len({_norm(item["q"]) for item in questions}) != len(questions):
        errors.append("takror savol bor")
    if sum("EMAS" in item["q"] for item in questions) > 2:
        errors.append("«EMAS» savollari 2 tadan ko'p")
    for number, item in enumerate(questions, 1):
        answer, wrong = item["a"], item["x"]
        options = [answer, *wrong]
        problems = []
        if len(wrong) != 3 or len({_norm(o) for o in options}) != 4:
            problems.append("4 ta har xil variant kerak")
        elif _stands_out(answer, wrong):
            problems.append("to'g'ri javob uzunligi ajralib turibdi")
        if any(len(o) > OPTION_MAX or _words(o) > OPTION_MAX_WORDS for o in options):
            problems.append("variant uzun")
        if len(item["q"]) > QUESTION_MAX:
            problems.append("savol uzun")
        if any(word in _norm(f"{item['q']} {' '.join(options)}") for word in BANNED):
            problems.append("taqiqlangan ibora")
        if not item.get("izoh"):
            problems.append("izoh yo'q")
        errors += [f"{number}-savol: {problem}" for problem in problems]
    return errors


def arrange(data: dict) -> list[tuple]:
    """(savol, qiyinlik, [(variant, to'g'rimi)]) — to'g'ri javob A–D da teng, tartib barqaror."""
    rng = random.Random(data["chapter_id"])  # noqa: S311 — tartib, sir emas
    slots = [index % 4 for index in range(len(data["questions"]))]
    rng.shuffle(slots)
    rows = []
    for item, slot in zip(data["questions"], slots, strict=True):
        options = [(text, False) for text in item["x"]]
        rng.shuffle(options)
        options.insert(slot, (item["a"], True))
        rows.append((item["q"], item["d"], options))
    return rows


def _current(topic: GameTopic) -> list[tuple]:
    return [
        (q.text["uz"], q.difficulty, [(o.text["uz"], o.is_correct) for o in q.options.all()])
        for q in topic.questions.order_by("order").prefetch_related("options")
    ]


@transaction.atomic
def load(data: dict, *, dry_run: bool = False) -> str:
    """Natija: `yozildi`, `o'zgarishsiz` yoki (dry-run) `yoziladi`."""
    chapter = PdfBookChapter.objects.get(pk=data["chapter_id"])
    rows = arrange(data)
    topic = GameTopic.objects.filter(pk=chapter.pk).first()
    if topic and _current(topic) == rows:
        return "o'zgarishsiz"
    if dry_run:
        return "yoziladi"
    topic = GameTopic.for_chapter(chapter)
    topic.questions.all().delete()
    for order, (text, difficulty, options) in enumerate(rows):
        question = Question.objects.create(
            topic=topic, text={"uz": text}, difficulty=difficulty, order=order
        )
        Option.objects.bulk_create(
            Option(question=question, text={"uz": value}, is_correct=correct, order=index)
            for index, (value, correct) in enumerate(options)
        )
    return "yozildi"


class Command(BaseCommand):
    help = "O'yin savollarini JSON fayl yoki papkadan yuklaydi."

    def add_arguments(self, parser):
        parser.add_argument("paths", nargs="+", type=Path)
        parser.add_argument("--dry-run", action="store_true")

    def handle(self, *args, paths, dry_run, **options):
        files = sorted(
            f for path in paths for f in (path.rglob("*.json") if path.is_dir() else [path])
        )
        data = {f: json.loads(f.read_text(encoding="utf-8")) for f in files}
        # Avval hammasi tekshiriladi: bitta xato bo'lsa hech narsa yozilmaydi.
        errors = [f"{f}: {error}" for f, item in data.items() for error in validate(item)]
        if errors:
            raise CommandError("\n".join(errors))
        results = Counter()
        for path, item in data.items():
            try:
                result = load(item, dry_run=dry_run)
            except PdfBookChapter.DoesNotExist as error:
                raise CommandError(f"{path}: mavzu bazada yo'q") from error
            results[result] += 1
            self.stdout.write(f"{result}: {path.name}")
        self.stdout.write(f"jami: {dict(results)}")
