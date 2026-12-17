"""Regenerate the original Gamr example sounds. Uses Python's standard library."""
from math import pi, sin
from pathlib import Path
import struct
import wave

RATE = 22050
DEST = Path(__file__).resolve().parents[1] / 'examples/audio/sounds'


def write(name, duration, sample):
    frames = bytearray()
    for frame in range(round(RATE * duration)):
        frames.extend(struct.pack('<h', round(32767 * sample(frame / RATE))))
    with wave.open(str(DEST / f'{name}.wav'), 'wb') as file:
        file.setparams((1, 2, RATE, 0, 'NONE', 'not compressed'))
        file.writeframes(frames)


def note(t, duration, frequency):
    envelope = min(1, t / .012, (duration - t) / .10)
    phase = 2 * pi * frequency * t
    return envelope * (sin(phase) + .22 * sin(phase * 2))


def catch(t):
    return .26 * note(t, .19, 659.25) if t < .095 else .26 * note(t - .095, .185, 987.77)


def hit(t):
    return .25 * note(t, .23, 130.81) + .12 * note(t, .23, 92.5)


def music(t):
    beat = int(t / .25)
    notes = [261.63, 392, 523.25, 392, 220, 329.63, 440, 329.63,
             174.61, 261.63, 349.23, 261.63, 196, 293.66, 392, 493.88]
    return .16 * note(t % .25, .25, notes[beat]) + .10 * note(t % 1, 1, notes[beat // 4 * 4] / 2)


DEST.mkdir(parents=True, exist_ok=True)
write('catch', .28, catch)
write('hit', .23, hit)
write('loop', 4, music)
