import random

import pytest

from apps.vocabulary import words


@pytest.mark.parametrize(
    ("raw", "key"),
    [("  Apple ", "apple"), ("Ёлка", "елка"), ("DON’T", "don't"), ("ice   cream", "ice cream")],
)
def test_normalize(raw, key):
    assert words.normalize(raw) == key


@pytest.mark.parametrize("word", ["apple", "banana", "яблоко", "ab", "level", "кот", "ice-cream"])
def test_scramble_never_equals_original_and_keeps_letters(word):
    for seed in range(200):
        shown = words.scramble(word, random.Random(seed))
        assert words.normalize(shown) != words.normalize(word)
        assert sorted(shown) == sorted(word)


@pytest.mark.parametrize("word", ["ice-cream", "don't", "New York"])
def test_scramble_keeps_locked_characters_in_place(word):
    for seed in range(100):
        shown = words.scramble(word, random.Random(seed))
        for index, char in enumerate(word):
            if char in "-' ":
                assert shown[index] == char


@pytest.mark.parametrize("word", ["a", "aaa", "её", "-"])
def test_scramble_impossible(word):
    assert words.scramble(word, random.Random(1)) is None


def test_scramble_avoids_forbidden_anagrams():
    for seed in range(100):
        shown = words.scramble("tar", random.Random(seed), forbidden={"rat", "art"})
        assert shown not in {"tar", "rat", "art"}


def test_anagrams_require_same_locked_positions():
    base = ["ток", "кто", "кот", "ко-т", "тор"]
    assert sorted(words.anagrams("кот", base)) == ["кто", "ток"]


@pytest.mark.parametrize(
    ("word", "level", "count"),
    [
        ("apple", "A1", 1),
        ("elephant", "A2", 1),
        ("apple", "B1", 1),
        ("banana", "B2", 2),
        ("window", "C1", 2),
        ("elephant", "C2", 3),
        ("cat", "C2", 1),
        ("ox", "C1", 1),
        ("a", "A1", 0),
    ],
)
def test_missing_count_by_level_and_length(word, level, count):
    assert words.missing_count(word, level) == count


def test_mask_prefers_position_with_unique_answer():
    # b_t -> bat/bit/but; _at va ba_ — raqibsiz pozitsiyalar.
    base = ["bat", "bit", "but"]
    for seed in range(50):
        puzzle = words.mask("bat", 1, base, random.Random(seed))
        assert puzzle.missing != (1,)
        assert puzzle.accepted == ["bat"]


def test_mask_accepts_alternatives_when_unavoidable():
    base = ["bat", "bit", "cat", "bad"]
    # Har pozitsiyada raqib bor: _at (cat), b_t (bit), ba_ (bad).
    for seed in range(30):
        puzzle = words.mask("bat", 1, base, random.Random(seed))
        assert puzzle.accepted[0] == "bat"
        assert len(puzzle.accepted) == 2
        for other in puzzle.accepted[1:]:
            assert all(other[i] == "bat"[i] for i in range(3) if i not in puzzle.missing)


def test_mask_never_removes_locked_characters():
    for seed in range(100):
        puzzle = words.mask("ice-cream", 3, [], random.Random(seed))
        assert 3 not in puzzle.missing
        assert puzzle.pattern[3] == "-"
        assert puzzle.pattern.count(None) == 3


def test_mask_treats_yo_as_ye():
    puzzle = words.mask("мёд", 1, ["мед"], random.Random(1))
    assert puzzle.accepted == ["мёд"]


@pytest.mark.parametrize(("word", "language"), [("bat", "en"), ("кот", "ru"), ("елка", "ru")])
def test_options_contain_answer_and_no_other_real_word(word, language):
    base = ["bat", "bit", "but", "bot", "bet", "cat", "hat", "кот", "кит", "рот", "елка"]
    for seed in range(100):
        rng = random.Random(seed)
        puzzle = words.mask(word, 1, base, rng)
        options = words.letter_options(word, puzzle.missing, language, base, rng)
        assert len(options) == 4
        assert len({words.normalize(o) for o in options}) == 4
        correct = "".join(word[i] for i in puzzle.missing)
        assert correct in options
        keys = {words.normalize(item) for item in base}
        for option in options:
            if option != correct:
                filled = list(word)
                for index, letter in zip(puzzle.missing, option, strict=True):
                    filled[index] = letter
                assert words.normalize("".join(filled)) not in keys


def test_options_for_several_blanks_have_matching_length():
    rng = random.Random(3)
    puzzle = words.mask("elephant", 3, [], rng)
    options = words.letter_options("elephant", puzzle.missing, "en", [], rng)
    assert all(len(option) == 3 for option in options)


@pytest.mark.parametrize(
    ("total", "sizes"),
    [(0, []), (30, [30]), (31, [30, 1]), (520, [30] * 17 + [10])],
)
def test_split_sets(total, sizes):
    items = list(range(total))
    sets = words.split_sets(items)
    assert [len(chunk) for chunk in sets] == sizes
    assert [item for chunk in sets for item in chunk] == items
