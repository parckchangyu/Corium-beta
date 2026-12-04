"""Render Tidemark Shift and Territos work foley from pinned, real instrument recordings."""
from functools import lru_cache
import hashlib
import json
from pathlib import Path
from urllib.parse import quote
from urllib.request import urlopen

import numpy as np
from scipy.signal import butter, sosfilt

ROOT = Path(__file__).resolve().parents[2]
SPEC = json.loads((ROOT / "docs/sound-coastal.json").read_text())
RATE = 44100


def instrument_files(cache):
    library = SPEC["instrumentLibrary"]
    directory = cache / "vsco"
    directory.mkdir(exist_ok=True)
    samples = {}
    for key, item in library["files"].items():
        file = directory / Path(item["path"]).name
        if not file.is_file():
            url = f"https://raw.githubusercontent.com/sgossner/VSCO-2-CE/{library['commit']}/{quote(item['path'])}"
            with urlopen(url, timeout=60) as response:
                data = response.read()
            if hashlib.sha256(data).hexdigest() != item["sha256"]:
                raise ValueError(f"Source digest changed: {item['path']}")
            file.write_bytes(data)
        data = file.read_bytes()
        if hashlib.sha256(data).hexdigest() != item["sha256"]:
            raise ValueError(f"Invalid orchestra recording: {file.name}")
        samples[key] = data
    if b"CC0 1.0 Universal" not in samples.pop("license"):
        raise ValueError("Missing orchestra CC0 declaration")
    return samples


class Studio:
    def __init__(self, archives, cache, ffmpeg):
        self.archives = archives
        self.instruments = instrument_files(cache)
        self.ffmpeg = ffmpeg

    @lru_cache(maxsize=None)
    def sample(self, name):
        if ":" in name:
            archive, member = name.split(":", 1)
            source = self.archives[archive].read(member)
        else:
            source = self.instruments[name]
        pcm = self.ffmpeg(["-i", "pipe:0", "-af", "highpass=f=38", "-ar", str(RATE),
                           "-ac", "2", "-f", "f32le", "pipe:1"], source)
        stereo = np.frombuffer(pcm, dtype="<f4").reshape(-1, 2)
        envelope = np.max(np.abs(stereo), axis=1)
        peak = float(envelope.max())
        first = np.flatnonzero(envelope > .006 * peak)[0]
        return stereo[max(0, first - 75):] / peak

    def note(self, source, seconds, rate=1, attack=.004, release=.12, cutoff=9400):
        sample = self.sample(source)
        count = min(round(seconds * RATE), int((len(sample) - 1) / rate))
        position = np.arange(count) * rate
        # Source recordings are band-limited before downsampling by the final studio master.
        index = position.astype(np.int32)
        fraction = (position - index)[:, None]
        stereo = sample[index] + (sample[index + 1] - sample[index]) * fraction
        stereo = sosfilt(butter(2, cutoff, fs=RATE, output="sos"), stereo, axis=0)
        time = np.arange(count) / RATE
        shape = np.minimum(1, time / attack) * np.minimum(1, (time[-1] - time) / release)
        return (stereo * shape[:, None]).astype(np.float32)

    def work_variant(self, layers, peak):
        length_ms = max(delay + duration for _, delay, duration, *_ in layers) + 40
        mix = np.zeros(round(RATE * length_ms / 1000), np.float32)
        for source, delay, duration, gain, rate, cutoff in layers:
            voice = self.note(source, duration / 1000, rate, release=.035, cutoff=cutoff)
            start = round(delay * RATE / 1000)
            mix[start:start + len(voice)] += voice.mean(axis=1) * gain
        mix = np.tanh(1.15 * mix)
        mix *= peak / np.max(np.abs(mix))
        # One mono work cue costs one voice on the phone, regardless of its studio layers.
        return self.ffmpeg(["-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "pipe:0",
                            "-ar", "24000", "-f", "s16le", "pipe:1"], mix.astype("<f4").tobytes())


# Four sections interlock around a 4-note port signal, D–A–E–F. MIDI octave C4 = 60.
# Each voicing supplies the pedal, upper string, rolled keys and a two-note harp ostinato.
PROGRESSION = [
    (38,57, [53,60,64], [62,69]), (34,53, [50,57,60], [62,65]),
    (41,57, [52,55,60], [64,67]), (36,55, [52,58,62], [62,67]),
    (38,57, [53,60,65], [65,69]), (43,57, [50,57,59], [62,69]),
    (34,53, [50,57,64], [65,69]), (33,52, [52,55,62], [62,64]),
]
SIGNAL = [
    [(0,74,1.35),(2.5,69,.8)], [(1.0,76,.85),(2.05,77,1.55)],
    [(.5,72,1.2),(2.35,67,.95)], [(1.35,74,1.9)],
    [(0,77,1.8),(2.55,76,.85)], [(.55,71,.9),(1.85,74,1.5)],
    [(.5,69,2.1)], [(1.35,64,1.2),(2.85,69,.8)]
]


def render_score(studio, file, ffmpeg):
    score = SPEC["score"]
    beat = 60 / score["tempo"]
    total = round(score["bars"] * 4 * beat * RATE)
    mix = np.zeros((total, 2), np.float32)
    note_roots = SPEC["rootMidiNotes"]
    # Deterministic performance variation is entirely offline.
    conductor = np.random.default_rng(300932)

    def place(source, bar, at, pitch, beats, level, pan, attack=.009, release=.16, cutoff=7400):
        ratio = 2 ** ((pitch - note_roots[source]) / 12) if source in note_roots else 1
        voice = studio.note(source, beats * beat, ratio, attack, release, cutoff)
        voice *= level * conductor.uniform(.90, 1.04) * np.sqrt([1 - pan, 1 + pan])
        start = round(((bar * 4 + at) * beat + conductor.uniform(-.009,.009)) * RATE) % total
        length = min(len(voice), total-start)
        mix[start:start+length] += voice[:length]
        if length < len(voice):
            mix[:len(voice)-length] += voice[length:]

    for bar in range(score["bars"]):
        opening, convoy, breakwater = bar < 4, 12 <= bar < 20, 20 <= bar < 24
        phrase = bar % 4 if opening else (bar-4) % 8
        if breakwater:
            phrase = [4,2,6,7][bar-20]
        bass, upper, chord, ostinato = PROGRESSION[phrase]
        place("cello",bar,0,bass,4.3,.36 if convoy else .28,-.18,.25,.56,3100)
        place("viola",bar,.16,upper,4.28,.13 if opening else .17,.29,.52,.66,3500)
        for i, pitch in enumerate(chord):
            place("piano",bar,.18+i*.09,pitch,3.25,.18 if not breakwater else .11,.04,.008,.45,3100)
        # 3+3+2 offbeats against the 4/4 pedal suggest a winch without masking work SFX.
        if not opening and not breakwater:
            for i,at in enumerate([0,1.5,3.0] if not convoy else [0,.75,1.5,2.5,3.25]):
                place("marimba",bar,at,ostinato[i%2]-12,.94,.23 if i==0 else .15,-.27,.005,.14,3800)
            place("drum",bar,.02,0,1.9,.29 if convoy else .18,0,.008,.26,480)
            place("log",bar,2.52,0,.85,.16,.3,cutoff=2400)
            if convoy:
                place("drum",bar,2.0,0,1.75,.17,0,.008,.22,440)
                place("brake",bar,3.52,0,.64,.065,.47,cutoff=2900)
                for at in [.51,1.51,2.52,3.53]:
                    place("shaker",bar,at,0,.42,.04 if at<3 else .062,-.31,cutoff=6100)
        if opening:
            if bar in (0,2):
                place("horn",bar,.58,[57,55][bar//2],4.48,.26,-.07,.31,.48,2600)
            place("harp",bar,.97,ostinato[0],2.6,.24,.42)
            if bar == 3:
                place("glock",bar,2.5,81,2.9,.13,-.42,cutoff=7000)
        else:
            for at,pitch,length in SIGNAL[phrase]:
                target = pitch-12 if breakwater else pitch
                place("harp",bar,at,target,length+.83,.35 if not convoy else .29,.28,.009,.29,6800)
                if convoy and at < 1.1:
                    place("glock",bar,at+.04,pitch+12,length+.52,.098,-.38,.006,.27,6500)
            if convoy or (bar >= 24 and bar % 2 == 0):
                place("horn",bar,.54,bass+19,3.44,.23 if convoy else .17,-.09,.32,.50,2950)
            if breakwater:
                place("harp",bar,2.54,chord[-1],2.7,.23,-.32,.006,.45,5800)
        if bar in (3,11,19,23,27):
            place("glock",bar,3.42,81 if bar == 27 else 76,3.45,.13,.44,.012,.72,6100)

    # Short stereo early reflections and late diffuse return keep the score continuous at loop.
    room = sosfilt(butter(2, 3400, fs=RATE, output="sos"), mix, axis=0).astype(np.float32)
    for delay, level in [(.047,.11),(.091,.076),(.154,.067),(.227,.058),(.318,.044),
                         (.463,.038),(.649,.029),(.831,.021),(1.119,.014)]:
        mix += level * np.roll(room[:, ::-1], round(delay * RATE), axis=0)
    ffmpeg(["-f","f32le","-ar",str(RATE),"-ac","2","-i","pipe:0","-af",
            "highpass=f=42,acompressor=threshold=0.29:ratio=1.6:attack=17:release=180,"
            "loudnorm=I=-23:LRA=8:TP=-2.5",
            "-map_metadata","-1","-metadata","title="+score["title"],"-metadata","artist=CORIUM",
            "-ar",str(RATE),"-ac","2","-c:a","aac","-b:a","96k","-movflags","+faststart",str(file)],
           mix.astype("<f4").tobytes())
