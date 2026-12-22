"""Speak a Short in your own voice, from a short recording of you.

    uv run --project shorts python shorts/make_short.py <script.json> --clone my-voice.m4a

The sample can be any audio file ffmpeg reads: 20 to 30 seconds of clear, natural
speech in a quiet room. Everything runs on this machine, so the recording is never
sent to a service. Keep it out of git, and only clone a voice whose owner agreed.

Pocket TTS (Kyutai, CC-BY-4.0) does the cloning. It sometimes drops or changes a
word, so every line is checked with speech recognition (NeMo Conformer, Apache-2.0)
and spoken again until it matches. The models (about 550 MB) download once.
"""

from __future__ import annotations

import difflib
import hashlib
import re
import subprocess
import tarfile
import urllib.request
from pathlib import Path

CACHE = Path.home() / ".cache/lesson-shorts"
RELEASES = "https://github.com/k2-fsa/sherpa-onnx/releases/download/"
SPEECH = ("tts-models", "sherpa-onnx-pocket-tts-2026-01-26", "cb2eab02aa70db813129d6d601cd5134ab0fcf55b557d0ee12460f2332200321")
LISTENER = ("asr-models", "sherpa-onnx-nemo-ctc-en-conformer-small", "83dcb462aece5bef4e8072c267419389f0b8d1f91152d8851765f284ff664caa")

SAMPLE_SECONDS = 30
TAKES = 6
GOOD_ENOUGH = 0.97  # share of the line's words heard back
WORST = 0.75
# The model swallows the start of what it says, so it says this first and it's cut off.
LEAD_IN = "Okay."


def model_dir(model: tuple[str, str, str]) -> Path:
    release, name, sha = model
    path = CACHE / name
    if not path.exists():
        CACHE.mkdir(parents=True, exist_ok=True)
        print(f"Downloading {name}…")
        part = CACHE / f"{name}.part"
        urllib.request.urlretrieve(f"{RELEASES}{release}/{name}.tar.bz2", part)
        with part.open("rb") as f:
            if hashlib.file_digest(f, "sha256").hexdigest() != sha:
                raise SystemExit(f"{name}: checksum mismatch")
        with tarfile.open(part) as tar:
            tar.extractall(CACHE, filter="data")
        part.unlink()
    return path


def words(text: str) -> str:
    """Letters only, so "plug in" and "plugin" count as the same thing."""
    return re.sub(r"[^a-z0-9]", "", text.lower())


def match(line: str, heard: str) -> float:
    return difflib.SequenceMatcher(None, words(line), words(heard), autojunk=False).ratio()


def load_sample(path: Path):
    import numpy as np

    rate = 24000
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", path, "-t", str(SAMPLE_SECONDS), "-ac", "1", "-ar", str(rate),
         "-af", "highpass=f=70,loudnorm=I=-20:TP=-2", "-f", "f32le", "-"],
        check=True, capture_output=True,
    ).stdout  # fmt: skip
    samples = np.frombuffer(raw, dtype="float32")
    if len(samples) < 5 * rate:
        raise SystemExit(f"{path}: need at least 5 seconds of speech to clone a voice.")
    return samples, rate


def cloned_voice(sample: Path):
    """Returns line -> (samples, sample rate), in the voice of the sample."""
    import numpy as np
    import sherpa_onnx as so

    reference, reference_rate = load_sample(sample)
    m = model_dir(SPEECH)
    pocket = so.OfflineTtsPocketModelConfig(
        **{part: str(m / f"{part}.onnx") for part in ("lm_flow", "lm_main", "encoder", "decoder", "text_conditioner")},
        vocab_json=str(m / "vocab.json"),
        token_scores_json=str(m / "token_scores.json"),
    )
    tts = so.OfflineTts(so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(pocket=pocket, num_threads=4)))
    ears = model_dir(LISTENER)
    listener = so.OfflineRecognizer.from_nemo_ctc(model=str(ears / "model.int8.onnx"), tokens=str(ears / "tokens.txt"))

    def take(line: str):
        config = so.GenerationConfig()
        config.reference_audio, config.reference_sample_rate = reference, reference_rate
        config.num_steps = 4
        config.extra = {"max_reference_audio_len": str(SAMPLE_SECONDS)}
        audio = tts.generate(f"{LEAD_IN} {line}", config)
        samples, rate = np.array(audio.samples, dtype="float32"), audio.sample_rate
        stream = listener.create_stream()
        stream.accept_waveform(rate, samples)
        listener.decode_stream(stream)
        heard = stream.result
        # The first word is the lead-in; cut at the quietest moment before the second.
        starts = [t for token, t in zip(heard.tokens, heard.timestamps) if token.startswith((" ", "\u2581"))]
        if len(starts) < 2 or words(heard.text.split()[0]) not in ("okay", "ok"):
            return 0.0, samples, rate
        window = int(0.02 * rate)
        lo, hi = int((starts[0] + 0.15) * rate), int((starts[1] + 0.05) * rate)
        cuts = range(lo, max(hi - window, lo + 1), window // 2)
        cut = min(cuts, key=lambda i: float(np.square(samples[i : i + window]).mean())) + window // 2
        return match(line, heard.text.split(" ", 1)[1]), samples[cut:], rate

    def speak(line: str):
        best = (-1.0, None, 0)
        for _ in range(TAKES):
            best = max(best, take(line), key=lambda t: t[0])
            if best[0] >= GOOD_ENOUGH:
                break
        if best[0] < WORST:
            raise SystemExit(f"The cloned voice couldn't say this clearly: {line!r}. Reword it, or try a cleaner sample.")
        print(f"  {best[0]:.0%} {line}")
        return best[1], best[2]

    return speak
