"""Master a downloaded Artlist instrumental as a repeatable, minute-long CORIUM cue."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess
import tempfile

import numpy as np

RATE = 44100
FRAMES = 60 * RATE
TAIL = round(.48 * RATE)
PCM = ['-f', 'f32le', '-ar', str(RATE), '-ac', '2']


def ffmpeg(args, data=None):
    return subprocess.run(['ffmpeg', '-hide_banner', '-nostdin', '-nostats', '-y', *args],
                          input=data, stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=True)


def volume(args, data=None):
    log = ffmpeg([*args, '-af', 'loudnorm=I=-23:LRA=9:TP=-2.5:print_format=json',
                  '-f', 'null', '-'], data).stderr.decode()
    stats = json.loads(re.search(r'\{\s*"input_i".*?\}', log, re.DOTALL)[0])
    return float(stats['input_i']), float(stats['input_tp'])


def decode(args):
    raw = ffmpeg(['-v', 'error', *args, '-vn', *PCM, 'pipe:1']).stdout
    return np.frombuffer(raw, dtype='<f4').reshape(-1, 2)


def digest(file):
    return hashlib.sha256(file.read_bytes()).hexdigest()


def master(source, output, title):
    original = decode(['-i', str(source)])
    tempo = len(original) / (FRAMES + TAIL)
    if not .88 < tempo < 1.12:
        raise ValueError('Review the arrangement before adapting this duration to the loop')
    # atempo changes tempo without transposing the original performance.
    stretched = decode(['-i', str(source), '-af', f'atempo={tempo:.9f}'])
    target = FRAMES + TAIL
    if abs(len(stretched) - target) > .004 * target:
        raise ValueError('Unexpected time-stretch length')
    positions = np.linspace(0, len(stretched)-1, target)
    samples = np.arange(len(stretched))
    loop = np.column_stack([np.interp(positions, samples, stretched[:, c]) for c in (0, 1)]).astype('<f4')
    # Continue the reverb across the wrap. Its first sample directly follows the final game frame.
    head = loop[:TAIL]
    entrance = np.minimum(1, np.arange(TAIL) / (.016 * RATE))[:, None]
    decay = np.cos(np.linspace(0, np.pi/2, TAIL))[:, None]
    head[:] = head * entrance + loop[FRAMES:] * decay
    pcm = loop[:FRAMES].tobytes()
    loudness, peak = volume([*PCM, '-i', 'pipe:0'], pcm)
    gain = min(-23 - loudness, -2.8 - peak)
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=output.parent) as work:
        candidate = Path(work) / output.name
        ffmpeg([*PCM, '-i', 'pipe:0', '-af', f'volume={gain:.3f}dB', '-map_metadata', '-1',
                '-metadata', f'title={title}', '-metadata', 'album=CORIUM - Territos',
                '-ar', str(RATE), '-ac', '2', '-c:a', 'aac', '-b:a', '112k',
                '-movflags', '+faststart', str(candidate)], pcm)
        level, true_peak = volume(['-i', str(candidate)])
        duration = float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries',
                         'format=duration', '-of', 'csv=p=0', str(candidate)]))
        if abs(duration-60) > .002 or abs(level+23) > 1 or true_peak > -2.0:
            raise ValueError('Encoded audio exceeds the level or loop duration target')
        candidate.replace(output)
    return dict(title=title, sourceSha256=digest(source), sourceSeconds=round(len(original)/RATE, 3),
                tempo=round(tempo, 6), gainDb=round(gain, 3), sha256=digest(output), seconds=duration,
                lufs=level, truePeakDbtp=true_peak, bytes=output.stat().st_size)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('output', type=Path)
    parser.add_argument('title')
    args = parser.parse_args()
    print(json.dumps(master(args.source, args.output, args.title)))
