"""Generate the original eClock alarm sounds using only Python's standard library."""

import argparse
import math
from pathlib import Path
import struct
import wave


SAMPLE_RATE = 44_100
DEFAULT_OUTPUT = Path(__file__).resolve().parents[1] / "app" / "assets" / "audio" / "alarms"

BELL_PARTIALS = ((1.0, 0.9, 0.075), (1.42, 0.38, 0.041), (1.93, 0.22, 0.028), (2.66, 0.10, 0.020))
PIEZO_PARTIALS = ((1.0, 0.90, 2.0), (2.0, 0.07, 0.8), (3.0, 0.16, 0.8))
CHIME_PARTIALS = ((1.0, 0.86, 0.20), (2.0, 0.30, 0.12), (3.01, 0.12, 0.075), (4.19, 0.04, 0.045))


def fade(frame, length):
    progress = min(1.0, frame / length)
    return (1.0 - math.cos(math.pi * progress)) / 2


def mix_note(samples, start, duration, pitch, level, partials, *, attack, release):
    first = round(start * SAMPLE_RATE)
    frames = round(duration * SAMPLE_RATE)
    attack_frames = round(attack * SAMPLE_RATE)
    release_frames = round(release * SAMPLE_RATE)
    oscillators = [(math.tau * pitch * ratio, amplitude, decay) for ratio, amplitude, decay in partials]

    for frame in range(frames):
        t = frame / SAMPLE_RATE
        envelope = fade(frame, attack_frames) * fade(frames - 1 - frame, release_frames)
        sample = sum(amplitude * math.exp(-t / decay) * math.sin(omega * t)
                     for omega, amplitude, decay in oscillators)
        samples[first + frame] += level * envelope * sample


def twin_bell():
    samples = [0.0] * round(3.52 * SAMPLE_RATE)
    for burst in (0.035, 1.235, 2.435):
        for strike in range(8):
            pitch, level = (1180, 0.92) if strike % 2 == 0 else (1395, 0.82)
            mix_note(samples, burst + strike * 0.105, 0.25, pitch, level, BELL_PARTIALS,
                     attack=0.003, release=0.026)
    return samples


def digital_beep():
    samples = [0.0] * round(3.24 * SAMPLE_RATE)
    for burst in (0.035, 1.075, 2.115):
        for start, pitch in ((0.0, 1880), (0.21, 2320), (0.42, 1880), (0.63, 2320)):
            mix_note(samples, burst + start, 0.145, pitch, 0.88, PIEZO_PARTIALS,
                     attack=0.009, release=0.017)
    return samples


def rising_chime():
    samples = [0.0] * round(3.80 * SAMPLE_RATE)
    notes = (
        (0.035, 620, 0.58), (0.295, 745, 0.66), (0.595, 925, 0.72), (0.925, 1110, 0.78),
        (1.625, 745, 0.69), (1.845, 925, 0.76), (2.085, 1110, 0.84), (2.345, 1285, 0.93),
        (2.775, 1110, 0.85), (3.025, 1460, 1.00),
    )
    for start, pitch, level in notes:
        mix_note(samples, start, 0.68, pitch, level, CHIME_PARTIALS, attack=0.007, release=0.050)
    return samples


def write_wav(path, samples, peak):
    scale = peak * 32_767 / max(map(abs, samples))
    pcm = struct.pack(f"<{len(samples)}h", *(round(sample * scale) for sample in samples))
    with wave.open(str(path), "wb") as output:
        output.setparams((1, 2, SAMPLE_RATE, 0, "NONE", "not compressed"))
        output.writeframes(pcm)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output-dir", type=Path, default=DEFAULT_OUTPUT)
    args = parser.parse_args()
    args.output_dir.mkdir(parents=True, exist_ok=True)

    for filename, synthesize, peak in (
        ("twin-bell.wav", twin_bell, 0.68),
        ("digital-beep.wav", digital_beep, 0.40),
        ("rising-chime.wav", rising_chime, 0.68),
    ):
        write_wav(args.output_dir / filename, synthesize(), peak)


if __name__ == "__main__":
    main()
