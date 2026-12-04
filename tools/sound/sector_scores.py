"""Offline performance of four Territos scores on the project's licensed acoustic sample library."""
import argparse
from functools import lru_cache
from pathlib import Path

import numpy as np
from scipy.signal import butter, sosfilt

from build import ffmpeg
from coastal import RATE, SPEC, Studio

# Bass roots and top notes are written as MIDI pitches. All four pieces quote A–G–D.
SCORES = {
    'first-light': ('First Light over Territos', 80, 4, 20, [50, 46, 53, 48, 50, 55, 46, 45]),
    'oxide-freight': ('Oxide Freight', 103, 5, 20, [38, 38, 41, 36, 38, 44, 43, 36]),
    'sapwood-echo': ('The Trees Remember', 120, 6, 20, [50, 53, 55, 48, 50, 57, 55, 48]),
    'core-watcher': ('The Watcher Below', 112, 4, 28, [38, 39, 38, 44, 41, 39, 43, 37]),
}
CALL = [(0, 69), (1.5, 67), (2.75, 62)]
ANSWER = [(0, 65), (.75, 64), (2, 62), (3.25, 69)]


def score(studio, slug, out):
    title, tempo, meter, bars, roots = SCORES[slug]
    beat = 60 / tempo
    mix = np.zeros((round(RATE * beat * meter * bars), 2), dtype=np.float32)
    durations = SPEC['rootMidiNotes']

    @lru_cache(maxsize=180)
    def sample(instrument, pitch, length):
        pitched = instrument in durations
        long_attack = instrument in ('horn', 'cello', 'viola')
        return studio.note(instrument, length * beat,
                           2 ** ((pitch - durations[instrument]) / 12) if pitched else 1,
                           attack=.11 if long_attack else .006,
                           release=.32 if long_attack else .14,
                           cutoff=4600 if long_attack else 7000)

    def add(voice, at, pitch, length, gain, pan=0):
        note = sample(voice, pitch, length)
        stereo = note * np.array([np.sqrt((1-pan)/2), np.sqrt((1+pan)/2)]) * gain
        start = round((bar*meter + at)*beat*RATE) % len(mix)
        count = min(len(note), len(mix)-start)
        mix[start:start+count] += stereo[:count]
        mix[:len(note)-count] += stereo[count:]

    for bar in range(bars):
        root = roots[bar % len(roots)]
        lift = bars//3 <= bar < bars-4
        phrase = CALL if bar % 4 == 0 else ANSWER if bar % 4 == 2 else []
        if slug == 'first-light':
            add('cello', 0, root, 4.3, .26, -.16)
            for i, interval in enumerate([0, 7, 14, 17]):
                add('piano', .15+i*.19, root+interval, 3.3, .15, .14)
            for at, pitch in phrase:
                add('horn' if lift else 'harp', at, pitch, 1.65, .40, -.13)
                if lift: add('glock', at+.06, pitch+12, 1.9, .08, .42)
            if bar % 2: add('viola', 1.5, root+16, 2.8, .20, .24)
            if lift: add('drum', .02, 0, 1.8, .15)
        elif slug == 'oxide-freight':
            for i, at in enumerate([0, 1.5, 3, 4]):
                add('cello', at, root+[0,7,0,12][i], .79, .28 if i==0 else .20, -.20)
                add('log' if i % 2 else 'brake', at+.035, 0, .47, .13, .30)
            add('drum', 0, 0, 2, .30)
            add('drum', 3, 0, 1.1, .17)
            for at, pitch in phrase: add('marimba', at+.5, pitch-12, .91, .34, -.24)
            if lift:
                add('viola', .53, root+19, 3.7, .21, .17)
                add('anvil', 4.52, 0, .48, .085, .39)
        elif slug == 'sapwood-echo':
            add('viola', .12, root+12, 5.9, .17, -.24)
            add('cello', 3.04 if bar%2 else 0, root, 3.1, .18, .25)
            for i, at in enumerate([0, 1, 2, 3.5, 4.5]):
                add('harp', at, root+[12,19,24,16,19][i], 2, .23 if i==0 else .14, .27)
            for at, pitch in phrase: add('marimba', at*1.35+.12, pitch, 1.8, .27, -.32)
            if bar % 4 == 3: add('glock', 4, 81, 3.2, .10, .44)
            if lift:
                add('log', .04, 0, .7, .14, -.35)
                add('log', 3.55, 0, .5, .08, .39)
        else:
            for i, at in enumerate([0, 1.5, 3]):
                add('drum', at, 0, 1.4, [.44,.24,.34][i], .03)
                add('piano', at+.015, root+[0,0,7][i], .91, .31, -.19)
                if lift: add('brake', at+.04, 0, .62, .16, .27)
            add('cello', .09, root+7, 3.8, .29, -.26)
            for at, pitch in phrase:
                add('horn', at, 112-pitch, 1.7, .38, -.05)
                add('glock', at+.045, pitch+12, 1.2, .10, .43)
            if lift:
                for at in [.5,1,2,2.5,3.5]: add('marimba', at, root+12, .45, .16, .25)
                if bar % 4 == 3: add('anvil', 3.6, 0, .85, .11, .37)
    room = sosfilt(butter(2, 3200, fs=RATE, output='sos'), mix, axis=0).astype(np.float32)
    for delay, level in [(.047,.12),(.091,.08),(.211,.055),(.387,.03),(.603,.018)]:
        mix += np.roll(room[:, ::-1], round(delay*RATE), axis=0)*level
    ffmpeg(['-f','f32le','-ar',str(RATE),'-ac','2','-i','pipe:0','-af',
            'highpass=f=38,loudnorm=I=-23:LRA=8:TP=-2.5','-map_metadata','-1','-metadata',
            'title='+title,'-ar',str(RATE),'-ac','2','-c:a','aac','-b:a','112k',
            '-movflags','+faststart',str(out/(slug+'.m4a'))],mix.astype('<f4').tobytes())


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('cache', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    studio = Studio({}, args.cache, ffmpeg)
    args.output.mkdir(parents=True, exist_ok=True)
    for name in SCORES: score(studio, name, args.output)
