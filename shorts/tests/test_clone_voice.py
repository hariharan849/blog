import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import clone_voice as cv  # noqa: E402


def test_match_ignores_spacing_and_punctuation_but_not_missing_words():
    line = "Google's open source plugin splits the job in two."
    assert cv.match(line, "google's open source plug in splits the job in two") == 1
    assert cv.match(line, "open source plug in splits the job in two") < cv.GOOD_ENOUGH
    assert cv.match("It already agrees with itself.", "but ready agrees with itself") < cv.GOOD_ENOUGH
