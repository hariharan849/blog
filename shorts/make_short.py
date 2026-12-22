"""Turn a Short's script into a vertical 1080x1920 MP4 with voiceover and captions.

    uv run --project shorts python shorts/make_short.py shorts/scripts/<lesson-slug>.json

Writes <slug>.mp4 and <slug>.txt (title and description to paste into YouTube) to
shorts/out/. The script's file name is the lesson's file name, which is how the
description gets its link.

The voice is Kokoro (Apache-2.0), run locally: no API key and no cost. Its model
files (about 120 MB) are downloaded once to ~/.cache/lesson-shorts. Also needs
ffmpeg, an emoji font, and Chromium (`playwright install chromium`, or point
CHROMIUM_PATH at one).
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import subprocess
import sys
import tempfile
import urllib.request
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

from clone_voice import CACHE, cloned_voice

ROOT = Path(__file__).resolve().parent
LESSONS = ROOT.parent / "frontend/content/lessons"
SITE_URL = os.environ.get("NEXT_PUBLIC_SITE_URL", "https://blog-topaz-chi.vercel.app").rstrip("/")
MODEL_URL = "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/"
MODEL_FILES = {
    "kokoro-v1.0.int8.onnx": "6e742170d309016e5891a994e1ce1559c702a2ccd0075e67ef7157974f6406cb",
    "voices-v1.0.bin": "bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d",
}

DEFAULT_VOICE = "af_heart"
FPS = 30
MAX_SECONDS = 180  # YouTube treats vertical videos up to 3 minutes as Shorts
LEAD, LINE_GAP, SCENE_GAP, TAIL = 0.3, 0.18, 0.4, 1.2  # seconds of silence
CAPTION_WORDS, CAPTION_CHARS = 5, 26


def model_file(name: str) -> Path:
    path = CACHE / name
    if not path.exists():
        CACHE.mkdir(parents=True, exist_ok=True)
        print(f"Downloading {name}…")
        part = path.with_suffix(".part")
        urllib.request.urlretrieve(MODEL_URL + name, part)
        if hashlib.sha256(part.read_bytes()).hexdigest() != MODEL_FILES[name]:
            part.unlink()
            raise SystemExit(f"{name}: checksum mismatch")
        part.rename(path)
    return path


def caption_chunks(line: str, start: float, end: float) -> list[dict]:
    """Split a spoken line into short captions, sharing its time out by word length."""
    words = line.split()
    # Punctuation is a pause, so it counts as a few extra letters.
    weights = [len(w) + 1.5 + (4 if w[-1] in ".,:;?!" else 0) for w in words]
    total, t, timed = sum(weights), start, []
    for word, weight in zip(words, weights):
        timed.append({"text": word, "start": round(t, 3)})
        t += (end - start) * weight / total
    groups: list[list[dict]] = [[]]
    for w in timed:
        g = groups[-1]
        full = len(g) == CAPTION_WORDS or len(" ".join(x["text"] for x in g + [w])) > CAPTION_CHARS
        if g and (full or g[-1]["text"][-1] in ".,:;?!"):
            groups.append([])
        groups[-1].append(w)
    # A caption of one leftover word flashes past: give it a neighbour.
    for before, last in zip(groups, groups[1:]):
        if len(last) == 1 and len(before) > 2 and before[-1]["text"][-1] not in ".,:;?!":
            last.insert(0, before.pop())
    ends = [g[0]["start"] for g in groups[1:]] + [round(end, 3)]
    return [{"start": g[0]["start"], "end": e, "words": g} for g, e in zip(groups, ends)]


def timeline(script: dict, durations: list[list[float]]) -> dict:
    """Script plus each line's spoken length -> scenes, captions and total duration."""
    t, scenes, captions = LEAD, [], []
    for scene, lengths in zip(script["scenes"], durations, strict=True):
        lines = []
        for text, seconds in zip(scene["say"], lengths, strict=True):
            lines.append({"start": round(t, 3), "end": round(t + seconds, 3)})
            captions += caption_chunks(text, t, t + seconds)
            t += seconds + LINE_GAP
        scenes.append({**scene, "start": lines[0]["start"], "lines": lines})
        t += SCENE_GAP - LINE_GAP
    return {"source": script["source"], "scenes": scenes, "captions": captions, "duration": round(t - SCENE_GAP + TAIL, 3)}


def ai_voice(voice: str):
    """A ready-made Kokoro voice: returns line -> (samples, sample rate)."""
    from kokoro_onnx import Kokoro

    kokoro = Kokoro(*(str(model_file(n)) for n in MODEL_FILES))
    return lambda line: kokoro.create(line, voice=voice, speed=1.05, lang="en-us")


def narrate(script: dict, wav: Path, speak) -> dict:
    import numpy as np
    import soundfile as sf

    clips, rate = [], 24000
    for scene in script["scenes"]:
        clips.append([])
        for line in scene["say"]:
            samples, rate = speak(line)
            loud = np.flatnonzero(np.abs(samples) > 0.01)  # trim the silence around the clip
            clips[-1].append(samples[loud[0] : loud[-1] + 1])
    data = timeline(script, [[len(c) / rate for c in scene] for scene in clips])
    track = np.zeros(int(data["duration"] * rate) + 1, dtype="float32")
    for scene, scene_clips in zip(data["scenes"], clips):
        for line, clip in zip(scene["lines"], scene_clips):
            at = int(line["start"] * rate)
            track[at : at + len(clip)] = clip
    sf.write(wav, track, rate)
    return data


def draw_frames(data: dict, folder: str, frames: list[int]) -> None:
    from playwright.sync_api import sync_playwright

    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"))
        page = browser.new_page(viewport={"width": 1080, "height": 1920})
        page.goto((ROOT / "scene.html").as_uri())
        overflowing = page.evaluate("d => load(d)", data)
        if overflowing:
            raise SystemExit(f"Too much text to fit in scene(s) {overflowing} (counted from 0): shorten them.")
        for n in frames:
            page.evaluate("t => render(t)", n / FPS)
            page.screenshot(path=f"{folder}/{n:05}.jpg", type="jpeg", quality=92)
        browser.close()


def description(script: dict, slug: str) -> str:
    tags = " ".join("#" + t for t in script["hashtags"])
    return (
        f"{script['title']}\n\n{script['description']}\n\n"
        f"Full lesson: {SITE_URL}/daily/lessons/{slug}\nSource: https://{script['source']}\n\n{tags}\n"
    )


def check(script: dict, slug: str) -> None:
    if not re.fullmatch(r"[\w-]+", slug) or not (LESSONS / f"{slug}.md").exists():
        raise SystemExit(f"No lesson called {slug}: name the script after its lesson file.")
    if len(script["title"]) > 100:
        raise SystemExit("YouTube titles can be at most 100 characters.")


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("script", type=Path)
    ap.add_argument("--out", type=Path, default=ROOT / "out")
    ap.add_argument("--stills", help="only draw these seconds as JPEGs, e.g. 1,12.5,30")
    ap.add_argument("--voice", help="try another Kokoro voice, e.g. am_fenrir, without editing the script")
    ap.add_argument("--clone", type=Path, metavar="SAMPLE", help="speak in the voice of this recording (see clone_voice.py)")
    args = ap.parse_args(argv)
    slug, script = args.script.stem, json.loads(args.script.read_text(encoding="utf8"))
    script["voice"] = args.voice or script.get("voice", DEFAULT_VOICE)
    check(script, slug)
    args.out.mkdir(parents=True, exist_ok=True)

    with tempfile.TemporaryDirectory() as tmp:
        wav = Path(tmp) / "voice.wav"
        data = narrate(script, wav, cloned_voice(args.clone) if args.clone else ai_voice(script["voice"]))
        if data["duration"] > MAX_SECONDS:
            raise SystemExit(f"{data['duration']:.0f}s is too long for a Short (limit {MAX_SECONDS}s).")
        if args.stills:
            draw_frames(data, str(args.out), [int(float(s) * FPS) for s in args.stills.split(",")])
            return 0
        total, workers = int(data["duration"] * FPS), max(1, (os.cpu_count() or 2) - 1)
        with ProcessPoolExecutor(workers) as pool:
            jobs = [pool.submit(draw_frames, data, tmp, list(range(i, total, workers))) for i in range(workers)]
            for job in jobs:
                job.result()
        video = args.out / f"{slug}.mp4"
        subprocess.run(
            ["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(FPS), "-i", f"{tmp}/%05d.jpg", "-i", wav,
             "-vf", "scale=in_color_matrix=bt601:in_range=pc:out_color_matrix=bt709:out_range=tv,format=yuv420p", "-colorspace", "bt709",
             "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv",
             "-af", "loudnorm=I=-14:TP=-1.5", "-ar", "48000", "-c:v", "libx264", "-crf", "18", "-preset", "fast",
             "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", video],
            check=True,
        )  # fmt: skip
    (args.out / f"{slug}.txt").write_text(description(script, slug), encoding="utf8")
    print(f"{video} ({data['duration']:.0f}s)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
