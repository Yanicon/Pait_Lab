#!/usr/bin/env python3
"""Offline, original PAIT Lab room sounds; no sampling of anyone else's audio.

Requires numpy/scipy and FFmpeg. Rendering is deterministic via fixed RNG seeds.
The application ships only the two encoded, independently controlled stems.
"""
import argparse
import math
from pathlib import Path
import subprocess
import tempfile
import numpy as np
from scipy import signal
from scipy.io import wavfile

RATE = 24_000
DURATION = 11.4
N = round(RATE * DURATION)
T = np.arange(N) / RATE

def band(rng, n, low, high, order=2):
    sections = signal.butter(order, [low, high], btype="bandpass", fs=RATE, output="sos")
    out = signal.sosfilt(sections, rng.normal(size=n))
    return out / max(np.std(out), 1e-8)

def taper_loop(x, ms=170):
    """Cross-overfade the first and last segment into one compatible joint."""
    n = round(ms * RATE / 1000)
    y = x.copy()
    w = np.sin(np.linspace(0, math.pi / 2, n)) ** 2
    tail, head = x[-n:].copy(), x[:n].copy()
    y[:n] = head * w + tail * (1 - w)
    return y[:-n]

def level(x, rms_db, limit):
    y = x - np.mean(x)
    y *= 10 ** (rms_db / 20) / np.sqrt(np.mean(y ** 2))
    return limit * np.tanh(y / limit)

def fireplace():
    rng = np.random.default_rng(2026121501)
    # Ember air bed, with rougher bursts nudging the room-pressure layer.
    wind = band(rng, N, 80, 267) * .19 + band(rng, N, 256, 1500) * .16
    wind *= .74 + .18 * np.sin(2 * np.pi * T / 2.45) + .08 * np.sin(2 * np.pi * T / .91)
    output = wind.copy()
    times = np.sort(rng.uniform(.09, DURATION - .10, 178))
    for k, at in enumerate(times):
        rare = (k % 17 == 0)
        end = rng.uniform(.033, .115) if rare else rng.uniform(.012, .047)
        size = max(300, round(end * RATE))
        t = np.arange(size) / RATE
        hi = rng.uniform(1900, 3650) if rare else rng.uniform(1400, 4200)
        lo = rng.uniform(370, 980)
        noise = band(rng, size, lo, hi)
        # One dry snap and a smaller follow-up snap from the same split.
        env = (1 - np.exp(-t / .0019)) * np.exp(-t / (end * .22))
        thump = band(rng, size, 90, 460) * np.exp(-t / (end * .56))
        gain = rng.uniform(.57, 1.15) if rare else rng.uniform(.17, .67)
        burst = (noise * env * 1.42 + thump * .32) * gain
        idx = round(at * RATE) + np.arange(size)
        np.add.at(output, idx % N, burst)
        if rare: np.add.at(output, (idx + round(.027 * RATE)) % N, burst * .28)
    # Roll off the dry hiss and cap the rare sharpest pops. Keep the
    # low ember bed and irregular snaps, without UI-like high transients.
    warm = signal.butter(2, 2850, btype="lowpass", fs=RATE, output="sos")
    return level(taper_loop(signal.sosfilt(warm, output)), -31.4, .103)

def cat_purr():
    rng = np.random.default_rng(2026121502)
    # Alternating inhalation/exhalation pulses. Preserve the low body but
    # carry the rumble rhythm in upper resonances for smaller speakers.
    breath_phase = (T / 2.91 - .034) % 1
    breath = .5 + .5 * np.sin(2 * np.pi * breath_phase)
    f = 24.7 + breath * 3.7 + .28 * np.sin(2 * np.pi * T / .88)
    phase = np.cumsum(f / RATE) % 1
    pulse = np.exp(-((phase - .23) / .084) ** 2) - .59 * np.exp(-((phase - .42) / .15) ** 2)
    resonances = []
    for lo, hi in [(48, 119), (110, 228), (243, 430), (365, 640)]:
        sec = signal.butter(2, [lo, hi], btype="bandpass", fs=RATE, output="sos")
        z = signal.sosfilt(sec, pulse)
        resonances.append(z / max(.002, np.std(z)))
    friction = band(rng, N, 165, 645) * (.17 + .13 * breath) * (pulse + .6)
    mix = (resonances[0] * .33 + resonances[1] * .49 +
           resonances[2] * .72 + resonances[3] * .25 + friction)
    mix *= .21 + .79 * np.power(breath, .72)
    mix += band(rng, N, 103, 210) * .065 * (.50 - .33 * breath)
    return level(taper_loop(mix), -25.8, .21)

def write(name, track, output):
    with tempfile.TemporaryDirectory() as d:
        wav = Path(d) / 'stem.wav'
        wavfile.write(wav, RATE, np.int16(np.clip(track, -1, 1) * 32767))
        subprocess.run(["ffmpeg","-v","error","-y","-i",str(wav),"-codec:a","libmp3lame",
                        "-b:a","24k","-map_metadata","-1",str(output / name)], check=True)

if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("out", type=Path)
    target=p.parse_args().out
    target.mkdir(parents=True, exist_ok=True)
    write("fire-crackle.mp3", fireplace(), target)
    write("cat-purr.mp3", cat_purr(), target)
