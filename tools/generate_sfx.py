"""Generate original chiptune-style sound effects into assets/sfx/.

These are synthesized from scratch (square waves, filtered noise, and bell
partials) to evoke classic handheld RPG sounds. No game audio is copied.

Run from the project root:
    python tools/generate_sfx.py

Re-running overwrites the generated files. To use your own sound instead,
drop a file into assets/sfx/ and point to it in sound-effects.js.
"""

import math
import random
import struct
import wave
from pathlib import Path

RATE = 22050
OUTPUT_DIR = Path(__file__).resolve().parent.parent / "assets" / "sfx"
random.seed(7)  # Deterministic output between runs.


def square(phase, duty=0.5):
    return 1.0 if (phase % 1.0) < duty else -1.0


def tone(freq, duration, volume=0.3, duty=0.5, attack=0.004, release=0.03,
         end_freq=None, vibrato=0.0):
    """Square-wave note with optional pitch slide and a short fade-out."""
    count = int(RATE * duration)
    samples = []
    phase = 0.0
    for i in range(count):
        t = i / RATE
        progress = i / count
        f = freq if end_freq is None else freq + (end_freq - freq) * progress
        if vibrato:
            f *= 1 + vibrato * math.sin(2 * math.pi * 7 * t)
        phase += f / RATE
        envelope = min(1.0, t / attack) if attack > 0 else 1.0
        remaining = duration - t
        if remaining < release:
            envelope *= max(0.0, remaining / release)
        samples.append(square(phase, duty) * volume * envelope)
    return samples


def noise(duration, volume=0.25, decay=20.0, smoothing=0.5):
    """Low-passed white noise with an exponential decay."""
    samples = []
    previous = 0.0
    for i in range(int(RATE * duration)):
        t = i / RATE
        previous += smoothing * (random.uniform(-1, 1) - previous)
        samples.append(previous * volume * math.exp(-decay * t))
    return samples


def bell(freq, duration, volume=0.3):
    """Metallic bell made from inharmonic sine partials."""
    partials = [(1.0, 1.0), (2.76, 0.5), (5.4, 0.25)]
    samples = []
    for i in range(int(RATE * duration)):
        t = i / RATE
        value = sum(weight * math.sin(2 * math.pi * freq * ratio * t) * math.exp(-(6 + ratio * 3) * t)
                    for ratio, weight in partials)
        samples.append(value * volume / 1.75)
    return samples


def silence(duration):
    return [0.0] * int(RATE * duration)


def sequence(*parts):
    combined = []
    for part in parts:
        combined.extend(part)
    return combined


def mix(*layers):
    """Sum layers. Each layer is (start_seconds, samples)."""
    length = max(int(start * RATE) + len(samples) for start, samples in layers)
    combined = [0.0] * length
    for start, samples in layers:
        offset = int(start * RATE)
        for i, value in enumerate(samples):
            combined[offset + i] += value
    return combined


def write(name, samples):
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    path = OUTPUT_DIR / f"{name}.wav"
    with wave.open(str(path), "wb") as wav:
        wav.setnchannels(1)
        wav.setsampwidth(2)
        wav.setframerate(RATE)
        frames = b"".join(
            struct.pack("<h", int(max(-1.0, min(1.0, s)) * 32767)) for s in samples
        )
        wav.writeframes(frames)
    print(f"wrote {path.relative_to(OUTPUT_DIR.parent.parent)} ({len(samples) / RATE:.2f}s)")


# Note frequencies (Hz).
C4, E4, G4 = 261.63, 329.63, 392.00
C5, D5, E5, F5, G5, A5, B5 = 523.25, 587.33, 659.25, 698.46, 783.99, 880.00, 987.77
C6, E6, G6 = 1046.50, 1318.51, 1567.98

SOUNDS = {
    # Title screen "press start" chime: quick rising arpeggio.
    "start": sequence(
        tone(C5, 0.07, duty=0.25), tone(E5, 0.07, duty=0.25),
        tone(G5, 0.07, duty=0.25), tone(C6, 0.26, duty=0.25, release=0.18),
    ),
    # Short UI click for toolbar, music controls, and links.
    "click": tone(1320, 0.035, volume=0.22, duty=0.25, release=0.015),
    # Selecting an item inside a menu (project list, About tabs).
    "select": sequence(tone(B5, 0.03, volume=0.22, duty=0.25), tone(E6, 0.05, volume=0.22, duty=0.25)),
    # Advancing a dialogue box.
    "text": tone(1760, 0.022, volume=0.16, duty=0.125, release=0.01),
    # Reading a sign or inspecting an object.
    "interact": sequence(tone(A5, 0.045, duty=0.25), tone(E6, 0.08, duty=0.25, release=0.05)),
    # Talking to an NPC.
    "talk": sequence(tone(E5, 0.05, duty=0.5), silence(0.012), tone(B5, 0.09, duty=0.5, release=0.05)),
    # Generic menu open / close sweeps.
    "open": tone(440, 0.16, volume=0.25, duty=0.25, end_freq=1320, release=0.05),
    "close": tone(1200, 0.13, volume=0.22, duty=0.25, end_freq=400, release=0.04),
    # Poké Ball style pop for the resume.
    "pokeball": sequence(
        noise(0.04, volume=0.3, decay=60, smoothing=0.9),
        tone(600, 0.08, volume=0.25, duty=0.25, end_freq=1600, release=0.01),
        mix((0.0, tone(1600, 0.14, volume=0.2, duty=0.125, release=0.11)),
            (0.04, tone(G6, 0.1, volume=0.12, duty=0.125, release=0.08))),
    ),
    # Television switching on for About Me.
    "tv": mix(
        (0.0, noise(0.03, volume=0.35, decay=80, smoothing=0.95)),
        (0.02, tone(3150, 0.38, volume=0.06, duty=0.5, release=0.2)),
        (0.02, noise(0.38, volume=0.16, decay=7, smoothing=0.35)),
    ),
    # Computer boot beeps for Projects, Contact, and the starter machine.
    "pc": sequence(
        tone(C6, 0.06, duty=0.125), silence(0.015),
        tone(G6 / 1.5 * 1.5, 0.06, duty=0.125), silence(0.015),
        tone(2093, 0.13, duty=0.125, release=0.08),
    ),
    # Door / building transition.
    "door": mix(
        (0.0, noise(0.07, volume=0.35, decay=25, smoothing=0.25)),
        (0.0, tone(220, 0.2, volume=0.16, duty=0.5, end_freq=110, release=0.08)),
        (0.1, noise(0.14, volume=0.28, decay=18, smoothing=0.15)),
    ),
    # Bicycle bell, two rings.
    "bike": mix((0.0, bell(2400, 0.32)), (0.13, bell(2400, 0.48))),
    # Short victory fanfare after choosing a starter.
    "fanfare": mix(
        (0.0, sequence(
            tone(C5, 0.1, duty=0.25), tone(E5, 0.1, duty=0.25), tone(G5, 0.1, duty=0.25),
            tone(C6, 0.28, duty=0.25, release=0.06), tone(G5, 0.1, duty=0.25),
            tone(C6, 0.45, duty=0.25, release=0.3, vibrato=0.006),
        )),
        (0.0, sequence(
            tone(C4, 0.3, volume=0.14, duty=0.5), tone(G4, 0.28, volume=0.14, duty=0.5),
            tone(E4, 0.1, volume=0.14, duty=0.5), tone(C4, 0.45, volume=0.14, duty=0.5, release=0.3),
        )),
    ),
}

if __name__ == "__main__":
    for sound_name, sound_samples in SOUNDS.items():
        write(sound_name, sound_samples)
