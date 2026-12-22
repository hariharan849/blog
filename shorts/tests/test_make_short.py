import json
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import make_short as ms  # noqa: E402

SCRIPTS = sorted((ROOT / "scripts").glob("*.json"))


def test_captions_keep_every_word_in_order_and_in_time():
    line = "The elephant remembers everything: your project, your requirements, every past decision."
    chunks = ms.caption_chunks(line, 2.0, 7.0)
    words = [w for c in chunks for w in c["words"]]
    assert " ".join(w["text"] for w in words) == line
    starts = [w["start"] for w in words]
    assert starts == sorted(starts) and starts[0] == 2.0 and chunks[-1]["end"] == 7.0
    assert all(len(c["words"]) <= ms.CAPTION_WORDS for c in chunks)


def test_timeline_lines_never_overlap():
    script = {"source": "x", "scenes": [{"kind": "statement", "say": ["a b", "c"]}, {"kind": "outro", "say": ["d"]}]}
    data = ms.timeline(script, [[1.0, 0.5], [2.0]])
    lines = [ln for s in data["scenes"] for ln in s["lines"]]
    assert all(a["end"] < b["start"] for a, b in zip(lines, lines[1:]))
    assert data["duration"] == pytest.approx(lines[-1]["end"] + ms.TAIL)


@pytest.mark.parametrize("path", SCRIPTS, ids=lambda p: p.stem)
def test_scripts_match_a_lesson_and_point_at_real_lines(path):
    script = json.loads(path.read_text(encoding="utf8"))
    ms.check(script, path.stem)
    for scene in script["scenes"]:
        assert scene["kind"] in {"statement", "versus", "flow", "outro"}
        for item in scene.get("cards", []) + scene.get("steps", []):
            assert 0 <= item["at"] < len(scene["say"])


def test_unknown_lesson_is_refused():
    with pytest.raises(SystemExit):
        ms.check({"title": "x"}, "no-such-lesson")
