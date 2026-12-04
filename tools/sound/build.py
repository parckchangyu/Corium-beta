#!/usr/bin/env python3
"""Build local Safari-compatible audio from verified creator-published CC0 archives."""
import argparse
import array
import hashlib
import json
import pathlib
import re
import subprocess
import sys
import tempfile
import urllib.request
import zipfile
import coastal

ROOT = pathlib.Path(__file__).resolve().parents[2]
SPEC = json.loads((ROOT / "docs/sound-sources.json").read_text())
OUT = ROOT / "dist/assets/audio"
RATE = 24000
START = "// BEGIN GENERATED SAMPLE INDEX"
END = "// END GENERATED SAMPLE INDEX"


def ffmpeg(arguments, data):
    return subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-nostdin", "-y",
                           *arguments], input=data, check=True, stdout=subprocess.PIPE).stdout


def archive(source, cache):
    file = cache / source["url"].rsplit("/", 1)[1]
    if not file.is_file():
        with urllib.request.urlopen(source["url"], timeout=90) as response:
            body = response.read()
        if hashlib.sha256(body).hexdigest() != source["sha256"]:
            raise ValueError(f"Source has changed: {file.name}")
        file.write_bytes(body)
    if hashlib.sha256(file.read_bytes()).hexdigest() != source["sha256"]:
        raise ValueError(f"Unexpected archive digest: {file.name}")
    return zipfile.ZipFile(file)


def build(cache):
    archives = {}
    credits = ["CORIUM audio", "Source recordings — Creative Commons Zero 1.0 Universal",
               "https://creativecommons.org/publicdomain/zero/1.0/", ""]
    try:
        for key, source in SPEC["sources"].items():
            source_zip = archives[key] = archive(source, cache)
            statement = source_zip.read(source["licenseFile"]).decode("utf-8-sig").lower()
            if "cc0" not in statement:
                raise ValueError(f"CC0 declaration missing from {key}")
            credits.extend([source["title"] + " — " + source["creator"], source["page"], ""])

        OUT.mkdir(parents=True, exist_ok=True)
        index = {}
        track = array.array("h")
        for kind, (key, name, max_seconds, gain) in SPEC["cues"].items():
            pcm = ffmpeg(["-i", "pipe:0", "-map", "0:a:0", "-af", "highpass=f=55",
                          "-ac", "1", "-ar", str(RATE), "-f", "s16le", "pipe:1"],
                         archives[key].read(name))
            samples = array.array("h")
            samples.frombytes(pcm)
            if sys.byteorder != "little":
                samples.byteswap()
            peak = max(map(abs, samples))
            first = next(i for i, value in enumerate(samples) if abs(value) > peak * .012)
            last = len(samples) - next(i for i, value in enumerate(reversed(samples)) if abs(value) > peak * .006)
            samples = samples[max(0, first - 72):min(last + 168, max(0, first - 72) + round(RATE * max_seconds))]
            index[kind] = [round(len(track) / RATE, 6), round(len(samples) / RATE, 6)]
            for i, value in enumerate(samples):
                fade = min(1, i / 30, (len(samples) - 1 - i) / (RATE * .016))
                track.append(round(value / peak * gain * 32767 * fade))
            track.extend([0] * round(RATE * .09))
        studio = coastal.Studio(archives, cache, ffmpeg)
        for kind, variants in coastal.SPEC["workSounds"].items():
            index[kind] = []
            for layers in variants:
                encoded = studio.work_variant(layers, coastal.SPEC["cueOutputPeak"][kind])
                samples = array.array("h")
                samples.frombytes(encoded)
                if sys.byteorder != "little":
                    samples.byteswap()
                index[kind].append([round(len(track) / RATE, 6), round(len(samples) / RATE, 6)])
                track.extend(samples)
                track.extend([0] * round(RATE * .09))
        if sys.byteorder != "little":
            track.byteswap()
        ffmpeg(["-f", "s16le", "-ar", str(RATE), "-ac", "1", "-i", "pipe:0",
                "-c:a", "libmp3lame", "-b:a", "64k", "-map_metadata", "-1",
                str(OUT / "corium-cues.mp3")], track.tobytes())
        music = SPEC["music"]
        ffmpeg(["-i", "pipe:0", "-map_metadata", "-1", "-af", "loudnorm=I=-25:LRA=9:TP=-3",
                "-ar", "44100", "-ac", "2", "-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart",
                str(ROOT / "dist" / music["runtime"])], archives[music["source"]].read(music["originalFile"]))
        coastal.render_score(studio, ROOT / "dist" / coastal.SPEC["score"]["runtime"], ffmpeg)
        library = coastal.SPEC["instrumentLibrary"]
        credits.extend(["VS Chamber Orchestra 2 Community Edition — Versilian Studios and contributors",
                        library["page"] + "/tree/" + library["commit"], "",
                        "Tidemark Shift — original CORIUM score, performed with the above CC0 samples.",
                        "Territos work sounds — original edits of the above CC0 samples.",
                        "Violet Tide — original Artlist AI music generated for CORIUM.",
                        "First Light over Territos, Oxide Freight, The Trees Remember, The Watcher Below — original Artlist AI music generated for CORIUM, edited and mastered for in-game playback."])
        (OUT / "CREDITS.txt").write_text("\n".join(credits).rstrip() + "\n")
        sound = ROOT / "dist/territos/v17/sound.js"
        js = sound.read_text()
        table = ",\n".join("    " + key + ":" + json.dumps(value) for key, value in index.items())
        js, count = re.subn(re.escape(START) + r".*?" + re.escape(END),
                            START + "\n  const sampleIndex={\n" + table + "\n  };\n  " + END, js, flags=re.S)
        if count != 1:
            raise ValueError("Missing runtime audio index markers")
        sound.write_text(js)
        print(f"{len(index)} cues, {len(track)/RATE:.2f} seconds with padding")
    finally:
        for source_zip in archives.values():
            source_zip.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=pathlib.Path, help="Local directory for verified source archives and samples")
    options = parser.parse_args()
    if options.cache:
        options.cache.mkdir(parents=True, exist_ok=True)
        build(options.cache)
    else:
        with tempfile.TemporaryDirectory() as folder:
            build(pathlib.Path(folder))
