"""Import the approved CORIUM field effects without a decoder on CI."""
from array import array
import argparse
import hashlib
import io
import json
import math
from pathlib import Path
import re
import subprocess
import sys
import wave
import zipfile

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
SOURCE = ROOT / "dist/assets/audio"
TARGET = ROOT / "unity/Corium/Assets/Resources/Corium/Generated/Audio"
PACK = HERE / "field-effects.zip"
PACK_SHA = "d84577f2929ac45e1bddffe1f067fe33538d108ac7b59eaeaa5472aadd74612e"
RATE = 22050
BANKS = {
    "sfx/field-foley.mp3": "a90e46e08deea25087919c588294833033db3bfef641fc3a79fe30e4d6f14965",
    "corium-cues.mp3": "436d150a7b24fed2b5b807da7762cb9493de0d3ef6f8a8173b84e1850be52702",
}
LOOPS = {
    "coastal-docks": "2529a18904ef68114161ca3014e176eee28e5633cc524c7bbe4193dfeb253a11",
    "ferric-quarry": "f4e816a048241cb59e10c8a886b7ee32960f3989749d45934a815cd64e04c306",
    "sapwood-grove": "331beb09e2882338b03db88b588b500f40de6e76b1fe683a9abc1fa7e4f388e8",
    "core-basin": "41f4e8e910b5c89dc314ba2b1b780182f7ecea8bf0a323b2221c515416270776",
}
CUES = ("select", "confirm", "error", "deploy", "win", "shot", "rifle", "pickup", "deposit")


def require(ok, message):
    if not ok:
        raise ValueError(message)


def regular(path):
    require(path.is_file() and path.resolve() == path, f"Missing or linked source {path}")
    return path.read_bytes()


def checked(path, digest):
    data = regular(path)
    require(hashlib.sha256(data).hexdigest() == digest, f"Unexpected audio digest {path}")
    return data


def windows():
    # Parse only numeric timing tables, never evaluate the JavaScript.
    text = regular(ROOT / "dist/territos/v17/sound.js").decode()
    def table(name):
        raw, = re.findall(r"const " + name + r"\s*=\s*(\{.*?\});", text, re.S)
        return json.loads(re.sub(r'(\w+):', r'"\1":', raw))
    fields, cues = table("fieldIndex"), table("sampleIndex")
    result = {}
    for family, variants in fields.items():
        for i, (start, length) in enumerate(variants):
            result[f"{family}{i}"] = ("sfx/field-foley.mp3", start / 1000, length / 1000)
    require(len(result) == 30, "Expected 30 field effects")
    for name in CUES:
        start, length = cues[name][0] if name in ("pickup", "deposit") else cues[name]
        result[name] = ("corium-cues.mp3", start, length)
    require(len(result) == 39 and all(re.fullmatch("[a-z0-9]{1,24}", k) for k in result), "Invalid cue names")
    fingerprint = hashlib.sha256(json.dumps(result, sort_keys=True, separators=(",", ":")).encode()).hexdigest()
    require(fingerprint == "8089c117cb7457769807c152f892e321546eda7ddafd7bfcbf9152142843e441", "Audio sprite positions changed: " + fingerprint)
    return result


def inspect_clip(name, data, frames, rate, verbose):
    with wave.open(io.BytesIO(data), "rb") as wav:
        require((wav.getnchannels(), wav.getsampwidth(), wav.getframerate(), wav.getnframes()) ==
                (1, 2, rate, frames), f"Invalid format or duration for {name}")
        samples = array("h", wav.readframes(frames))
    if sys.byteorder != "little":
        samples.byteswap()
    require(len(samples) == frames and len(data) == frames * 2 + 44, f"Invalid PCM size {name}")
    peak = max(map(abs, samples)) / 32768
    rms = math.sqrt(sum(s*s for s in samples) / frames) / 32768
    if verbose:
        print(f"{name:16s} {frames/rate:7.4f}s   peak {20*math.log10(peak):6.2f}   RMS {20*math.log10(rms):6.2f} dBFS")
    require(.01 < peak < .9999 and .002 < rms < .50, f"Out-of-range peak/RMS in {name}")


def repack():
    # Offline maintenance only. FFmpeg must read seekable local files so that
    # the encoder delay is removed before applying the official sprite clock.
    bank = {}
    for name in BANKS:
        bank[name] = subprocess.check_output([
            "ffmpeg", "-v", "error", "-nostdin", "-i", str(SOURCE / name),
            "-map", "0:a:0", "-ar", str(RATE), "-ac", "1", "-f", "s16le", "pipe:1",
        ])
    stream = io.BytesIO()
    with zipfile.ZipFile(stream, "w") as z:
        for key, (src, start, duration) in windows().items():
            offset, frames = round(start * RATE), round(duration * RATE)
            payload = bank[src][offset*2:(offset+frames)*2]
            data = io.BytesIO()
            with wave.open(data, "wb") as wav:
                wav.setparams((1, 2, RATE, frames, "NONE", "NONE"))
                wav.writeframes(payload)
            inspect_clip(key, data.getvalue(), frames, RATE, True)
            info = zipfile.ZipInfo(key + ".wav")
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            z.writestr(info, data.getvalue(), compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
    blob = stream.getvalue()
    require(len(blob) <= 850000 and not PACK.is_symlink(), "Unsafe or oversized effect bank")
    PACK.write_bytes(blob)
    print(len(blob), "bytes", hashlib.sha256(blob).hexdigest())


def prepare_audio(verbose=False):
    for name, digest in BANKS.items():
        checked(SOURCE / name, digest)
    specs = windows()
    require(PACK.stat().st_size <= 850000, "Oversized audio pack")
    clips = {}
    with zipfile.ZipFile(io.BytesIO(checked(PACK, PACK_SHA))) as z:
        require(sorted(z.namelist()) == sorted(key + ".wav" for key in specs), "Missing or duplicate effect")
        for key, (_, _, duration) in specs.items():
            info = z.getinfo(key + ".wav")
            frames = round(duration * RATE)
            require(info.file_size == 44 + frames * 2 and info.external_attr >> 16 == 0o100644,
                    f"Invalid archived clip {key}")
            clips[key] = z.read(info)
            inspect_clip(key, clips[key], frames, RATE, verbose)
    for key, digest in LOOPS.items():
        clips[key] = checked(SOURCE / "ambience" / (key + ".wav"), digest)
        inspect_clip(key, clips[key], 480000, 16000, verbose)

    for key in ("switch-command","switch-action","ring"):
        clips[key] = regular(TARGET.parents[1] / "Sfx" / (key + ".wav"))
    # Portable PCM: do not depend on the host browser supporting AAC inside FSB.
    # Four bytes of sample rate, followed by signed little-endian mono samples.
    # Only the fixed, verified key set becomes paths. No ZipFile.extract.
    require(TARGET.resolve() == TARGET, "Linked audio output")
    TARGET.mkdir(parents=True, exist_ok=True)
    for key, data in clips.items():
        with wave.open(io.BytesIO(data)) as w:
            require(w.getsampwidth()==2 and w.getnchannels()==1, "Expected mono PCM16")
            data=w.getframerate().to_bytes(4,'little')+w.readframes(w.getnframes())
        path = TARGET / (key + ".bytes")
        # Remove the previous generated format on an incremental rebuild.
        old = path.with_suffix(".wav")
        if old.exists():
            require(not old.is_symlink(), "Linked prior audio output")
            old.unlink()
        require(not path.is_symlink(), "Linked output " + key)
        if not path.exists() or regular(path) != data:
            tmp = path.with_suffix(".bytes.tmp")
            with tmp.open("xb") as f:
                f.write(data)
            tmp.replace(path)
    print(f"CORIUM audio: {len(specs)} effects, {len(LOOPS)} regional loops")


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--repack", action="store_true", help="Rebuild the archive locally with FFmpeg")
    if cli.parse_args().repack:
        for name, digest in BANKS.items():
            checked(SOURCE / name, digest)
        repack()
    else:
        prepare_audio(verbose=True)
