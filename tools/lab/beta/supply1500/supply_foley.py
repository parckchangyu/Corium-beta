#!/usr/bin/env python3
"""Render the five original CORIUM supply cues from noise and oscillators.

Run with Python 3, numpy, scipy and ffmpeg with libmp3lame. No sample files,
network, plug-ins, playback library or other asset dependencies. Positional
argument is the output directory. WAV is 48 kHz stereo signed 16-bit PCM.
"""
import argparse
from pathlib import Path
import subprocess

import numpy as np
from scipy import signal
from scipy.io import wavfile

SR = 48000
ROOT = 146.832384  # D3


def time(seconds):
    return np.arange(round(SR * seconds)) / SR


def band(x, lo, hi, order=2):
    sos = signal.butter(order, (lo, hi), btype='bandpass', fs=SR, output='sos')
    return signal.sosfilt(sos, x, axis=0)


def ramp(t, length):
    return np.sin(np.pi * .5 * np.clip(t / length, 0, 1)) ** 2


def decay(t, attack, release):
    return ramp(t, attack) * np.exp(-t / release)


class Stage:
    def __init__(self, sec, seed):
        self.t = time(sec)
        self.rng = np.random.default_rng(seed)
        self.bus = np.zeros((len(self.t), 2))

    def add(self, at, wave, pan, gain):
        p = (1 + pan) * np.pi * .25
        start = round(at * SR)
        if start < 0:
            wave, start = wave[-start:], 0
        n = min(len(wave), len(self.t) - start)
        if n > 0:
            self.bus[start:start+n] += (wave[:n] * gain)[:, None] * [np.cos(p), np.sin(p)]

    def noise(self, t, lo, hi):
        x = band(self.rng.standard_normal(len(t)), lo, hi)
        return x / np.sqrt(np.mean(x*x))

    def puff(self, at, gain, lo, hi, attack, release, pan=0, reverse=False):
        t = time(min(4.5 * release + attack, len(self.t) / SR))
        env = decay(t, attack, release) * ramp(t[-1] - t, min(.018, release))
        x = self.noise(t, lo, hi) * env
        self.add(at - t[-1] if reverse else at, x[::-1] if reverse else x, pan, gain)

    def weight(self, at, gain, pan=0, f=61, length=.16):
        # Short high-velocity strike on a low membrane, plus a wooden knock.
        t = time(length * 5)
        phase = 2*np.pi * f * (t + .010*(1-np.exp(-t/.011)) + .034*(1-np.exp(-t/.046)))
        x = np.sin(phase) + .36*np.sin(phase*1.991) + .19*np.sin(phase*3.054)
        self.add(at, np.tanh(1.3*x)*decay(t, .002, length), pan, gain)
        self.puff(at, .34*gain, 95, 490, .0015, .31*length, pan)
        self.puff(at, .13*gain, 650, 2200, .0005, .062*length, pan)

    def metal(self, at, gain, f, length, pan=0):
        # Differently damped modes of a struck plate. A second, shorter
        # friction onset above the pitch gives the surface a hard edge.
        t = time(length * 5)
        x = np.zeros_like(t)
        for mode, amp in ((1,.68),(1.38,.38),(2.43,.51),(3.05,.3),(4.62,.24),(6.8,.19),(8.9,.08)):
            freq = f * mode * self.rng.uniform(.994, 1.006)
            if freq > 11200:
                continue
            phase = 2*np.pi*freq*(t + .00021*(1-np.exp(-t/.006)))
            x += amp*np.sin(phase + self.rng.uniform(-np.pi,np.pi))*decay(t,.00045,length/mode**.55)
        self.add(at, x, pan, gain)
        self.puff(at, gain*.76, 1150, 8300, .00035, .004, pan)
        self.puff(at+.002, gain*.41, 250, 970, .0008, .009, pan)

    def latch(self, at, gain, f, pan):
        self.puff(at, gain*.21, 500, 5800, .003, .015, pan, True)
        self.metal(at, gain*.425, f*1.8, .028, pan)
        self.weight(at+.003, gain*.606, pan, 99, .042)
        self.puff(at+.004, gain*.43, 520, 5400, .001, .021, pan)
        self.puff(at+.025, gain*.38, 102, 640, .001, .024, pan)
        self.metal(at+.024, gain*.54, f, .06, pan*.81)
        self.metal(at+.043, gain*.37, f*3.71, .05, pan*.72)
        self.puff(at+.012,gain*.32,3400,9700,.001,.018,pan)
        self.metal(at+.069,gain*.18,f*4.12,.075,pan*.6)

    def air(self, at, gain, sec, reverse=False):
        # Two sides of the chamber open at slightly different speeds.
        t = time(sec)
        k = t / sec
        for pan in (-.74, .74):
            lo = self.noise(t, 135, 830)
            hi = self.noise(t, 1300, 10600)
            bright = (lo*(1-k)**2 + .62*hi*k**1.6 + self.noise(t,400,2300)*.44)
            env = np.sin(np.pi*k)**1.6
            x = bright * env
            self.add(at, x[::-1] if reverse else x, pan, gain)

    def bloom(self, at, gain, sec, notes, attack=.095):
        # Bowed sections. Each voice has slow independent beating, a noisy
        # air component and partially phase-locked harmonics at the onset.
        t = time(sec)
        for i, ratio in enumerate(notes):
            freq = ROOT*ratio
            env = ramp(t, attack) * ramp(sec-t, sec*.72)
            for side in (-1, 1):
                vibrato = self.rng.uniform(3.2,5.4)
                phi = self.rng.uniform(0, 2*np.pi)
                cents = self.rng.uniform(.001,.004)*side
                phase = 2*np.pi*freq*((1+cents)*t - .00034*(1-np.exp(-t/.045)))
                phase += .17*np.sin(t*2*np.pi*vibrato+phi)
                x = np.zeros_like(t)
                for h in range(1,9):
                    x += np.sin(h*phase + self.rng.uniform(0,6.28)) * np.exp(-h*freq/4300) / h**1.35
                x += .12*self.noise(t, freq*.97, freq*1.04)
                self.add(at+.006*i, x*env, side*(.32+i*.061), gain/np.sqrt(ratio))

    def glass(self, at, gain, note, sec, pan):
        # Glass struck with felt. The inharmonic partials die first.
        t = time(sec*5)
        for i, (ratio, strength) in enumerate(((1,.8),(1.006,.33),(2.01,.3),(2.74,.23),(4.12,.12))):
            freq = ROOT*note*ratio
            if freq < 10500:
                x = np.sin(t * 2*np.pi*freq) * decay(t,.002,sec/ratio**.85)
                self.add(at, x, np.clip(pan+(-1)**i*.1,-1,1), gain*strength)
        self.puff(at, gain*.42, 600, 6900, .001, .008, pan)

    def room(self, wet, sec):
        # A narrow pre-delay, irregular wall returns and a diffuse decay.
        dry = self.bus.copy()
        source = dry.mean(axis=1)
        t = time(sec)
        for ch in range(2):
            ir = self.noise(t, 220, 4100)*decay(t, .034, sec/6)*ramp(sec-t, .04)
            ir *= .65/np.linalg.norm(ir)
            for j, d in enumerate((.017,.030,.041,.069,.092)):
                ir[round((d+self.rng.uniform(0,.009))*SR)] += .57*.79**j
            self.bus[:,ch] += wet*signal.fftconvolve(source,ir)[:len(source)]

    def render(self, folder, name, peak, rms, fade, encode):
        x = band(self.bus, 34, 14800, 3)
        x *= (ramp(self.t,.001)*ramp(self.t[-1]-self.t,fade))[:,None]
        # Mild peak rounding. Preserve the impact dynamics and leave at
        # least 2 dB headroom for MP3 reconstruction on a mobile player.
        level = 10**(peak/20)
        y = np.tanh(x * (10**(rms/20)/level) / np.sqrt(np.mean(x*x))) * level
        pcm = np.rint(y*32767).astype('<i2')
        path = folder/(name+'.wav')
        wavfile.write(path, SR, pcm)
        if encode:
            subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(path),
                            '-map_metadata','-1','-c:a','libmp3lame','-b:a','128k','-write_xing','1',
                            str(path.with_suffix('.mp3'))], check=True)


def opening():
    s = Stage(2.08, 99381)
    # Approach, steel on deck, recoil of the feet.
    s.air(.0,.22,.218,True)
    s.puff(.069,.14,40,300,.045,.052)
    s.weight(.150,1.16,f=51,length=.141)
    s.metal(.151,.55,158,.225,-.19)
    s.metal(.161,.34,322,.189,.31)
    s.metal(.151,.208,1670,.138,.14)
    s.puff(.156,.215,460,4150,.001,.03)
    s.puff(.166,.14,1900,9500,.003,.041)
    s.weight(.197,.42,.19,108,.063)
    s.metal(.229,.11,610,.037,-.42)
    s.metal(.266,.055,492,.028,.41)
    # Locks release from left to right. Keep the transient character in mono.
    s.latch(.49,.72,311,-.54)
    s.latch(.64,.78,268,.48)
    s.puff(.855,.11,550,3500,.008,.045,.1,True)
    s.air(.575,.17,.557)
    s.bloom(.54,.050,.556,[.5,1,1.4983,2.997],attack=.315)
    # Air-tight seal, gear sweep, the release.
    s.puff(.87,.134,2560,10000,.01,.091,-.21)
    s.puff(.894,.15,1060,6800,.024,.12,.38)
    s.puff(1.075,.35,54,285,.028,.047,0,True)
    s.weight(1.10,1.29,f=48,length=.245)
    s.metal(1.101,.44,205,.225,.03)
    s.puff(1.103,.31,72,870,.009,.143)
    s.puff(1.102,.16,1860,9190,.003,.081)
    s.bloom(1.084,.148,.882,[.5,1,1.4983,2,3,4.49],attack=.079)
    s.air(1.065,.187,.569)
    for k in range(12):
        s.metal(1.108+k*.026,.033*(1+k*.04),285+k*6,.019,.04*k-.2)
    s.weight(1.44,.84,.09,91,.079)
    s.metal(1.442,.330,301,.102,-.19)
    s.metal(1.469,.125,627,.044,.31)
    # The token comes up through the last vapour as the reward takes over.
    s.air(1.422,.178,.394)
    for k, r in enumerate((3,4,4.49,6,8,9)):
        s.glass(1.485+.032*k,.081/(1+k*.075),r,.133,-.64+.23*k)
    s.room(.387,1.061)
    return s


def recruit():
    s = Stage(1.55, 33285)
    s.weight(.004,.858,f=70,length=.221)
    s.metal(.003,.258,294,.16,.02)
    s.metal(.015,.148,576,.121,-.2)
    s.puff(.004,.14,480,7200,.004,.061)
    s.air(.018,.103,.449)
    s.bloom(.0,.192,1.14,[.5,1,1.4983,2,2.5198,3,4.49],attack=.067)
    s.glass(.006,.394,4,.371,-.12)
    s.glass(.041,.199,5.0397,.275,.32)
    s.glass(.069,.193,6,.326,-.36)
    s.glass(.159,.222,8,.342,.25)
    s.glass(.249,.091,12,.259,-.26)
    s.puff(.125,.081,4320,11800,.119,.181,.2)
    for k in range(16):
        s.glass(s.rng.uniform(.14,.58),s.rng.uniform(.013,.037),
                s.rng.choice((6,8,9,10.079,12,16)),.076,s.rng.uniform(-.8,.8))
    s.room(.575,1.15)
    return s


def shards():
    s = Stage(.91, 33286)
    s.weight(.004,.736,f=93,length=.126)
    s.metal(.006,.288,351,.079,-.12)
    s.puff(.004,.154,1310,7200,.004,.044)
    s.air(.0,.142,.24)
    for k,(dt,r) in enumerate(((.014,6),(.066,8),(.109,4.49),(.149,4),(.192,6),(.213,3),(.259,4),(.276,4.49))):
        pan = s.rng.uniform(-.625,.625)
        s.glass(dt,.228*.925**k,r,.134,pan)
        s.metal(dt,.114*.901**k,r*94,.046,pan)
    s.weight(.24,.322,.05,105,.073)
    for dt,r,pan in ((.36,8,.18),(.402,12,.51),(.481,8,-.1)):
        s.glass(dt,.071, r,.073,pan)
        s.metal(dt,.029, 237*r,.024,pan)
    s.room(.42,.634)
    return s


def summary():
    s = Stage(1.44, 33287)
    s.air(0,.172,.255,True)
    s.latch(.011,.51,244,-.38)
    s.latch(.075,.41,358,.39)
    s.weight(.136,1.12,f=53,length=.25)
    s.puff(.145,.224,150,1500,.003,.077)
    s.metal(.141,.394,220,.173)
    s.metal(.161,.13,862,.107,.49)
    s.bloom(.121, .233,1.2,[.5,1,1.4983,2,3,4],attack=.054)
    s.bloom(.27,.134,.91,[1,2.5198,3,4,5.0397],attack=.091)
    for i, r in enumerate((3,4,6)):
        s.glass(.138+.027*i, .228-i*.035,r,.226,(-1)**i*.29)
    s.air(.10,.127,.38)
    s.metal(.267,.144,586,.13,-.14)
    s.glass(.265,.203,4,.235,.28)
    s.room(.51,.83)
    return s


def tap():
    s = Stage(.158, 33288)
    s.weight(.002,.62,f=158,length=.027)
    s.metal(.002,.25,498,.023,-.04)
    s.metal(.018,.164,657,.019,.16)
    s.room(.125,.12)
    return s


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output', nargs='?', default='.', type=Path)
    parser.add_argument('--wav-only', action='store_true')
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    for fn, name, peak, rms, fade in (
        (opening, 'open', -2.8, -18.3, .39),
        (recruit, 'new', -3.5, -19.2, .226),
        (shards, 'shards', -4.5, -22.7, .124),
        (summary, 'summary', -3.25, -19.45, .232),
        (tap, 'tap', -6.7, -24.9, .053),
    ):
        fn().render(args.output,name,peak,rms,fade,not args.wav_only)
