import json

import pytest
from django.core.management import CommandError, call_command

from apps.games.models import Question


def payload(chapter_id):
    plan = ["easy"] * 7 + ["medium"] * 6 + ["hard"] * 3
    return {
        "chapter_id": str(chapter_id),
        "questions": [
            {
                "d": d,
                "q": f"Savol {n}?",
                "a": f"aaa{n}",
                "x": ["bir", "ikki", "uch"],
                "izoh": "i",
            }
            for n, d in enumerate(plan)
        ],
    }


def run(tmp_path, data, **options):
    path = tmp_path / "mavzu.json"
    path.write_text(json.dumps(data), encoding="utf-8")
    call_command("load_game_questions", str(path), **options)


def test_load_replaces_old_questions_once(topics, tmp_path):
    chapter = topics.chapter()
    data = payload(chapter.pk)

    run(tmp_path, data, dry_run=True)
    assert not Question.objects.filter(topic__chapter=chapter, text__uz="Savol 0?").exists()

    run(tmp_path, data)
    ids = set(Question.objects.filter(topic__chapter=chapter).values_list("pk", flat=True))
    run(tmp_path, data)
    assert set(Question.objects.filter(topic__chapter=chapter).values_list("pk", flat=True)) == ids
    assert len(ids) == 16
    correct = [
        q.options.get(is_correct=True).order
        for q in Question.objects.filter(topic__chapter=chapter)
    ]
    assert sorted(correct.count(slot) for slot in range(4)) == [4, 4, 4, 4]


def test_invalid_file_writes_nothing(topics, tmp_path):
    data = payload(topics.chapter().pk)
    data["questions"][0]["x"] = ["bir", "bir", "uch"]
    before = Question.objects.count()
    with pytest.raises(CommandError):
        run(tmp_path, data)
    assert Question.objects.count() == before
