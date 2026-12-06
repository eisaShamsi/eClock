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
MECHANICAL_PARTIALS = (
    (1.0, 0.61, 0.115), (1.56, 0.38, 0.068), (2.13, 0.24, 0.050),
    (2.76, 0.19, 0.038), (4.82, 0.08, 0.022), (6.28, 0.06, 0.014),
)
TOWER_PARTIALS = (
    (0.5, 0.15, 0.80), (1.0, 0.60, 0.72), (1.20, 0.26, 0.46),
    (1.50, 0.16, 0.42), (2.02, 0.43, 0.32), (2.51, 0.20, 0.25), (3.05, 0.10, 0.17),
)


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


def classic_bell():
    samples = [0.0] * round(4.08 * SAMPLE_RATE)
    for burst in (0.04, 1.40, 2.76):
        for strike in range(18):
            # A fast, slightly uneven hammer alternates between the two bell bowls.
            offset = 0.004 if strike % 2 else 0
            pitch, level = (962, 0.90) if strike % 2 == 0 else (1208, 0.74)
            mix_note(samples, burst + strike * 0.052 + offset, 0.27, pitch, level,
                     MECHANICAL_PARTIALS, attack=0.002, release=0.035)
    return samples


def westminster():
    samples = [0.0] * round(4.20 * SAMPLE_RATE)
    # The traditional first-quarter Cambridge/Westminster phrase, G♯4–F♯4–E4–B3.
    notes = ((0.045, 68, 1.52), (0.700, 66, 1.52), (1.355, 64, 1.52), (2.010, 59, 1.93))
    for start, midi_note, duration in notes:
        pitch = 440 * 2 ** ((midi_note - 69) / 12)
        mix_note(samples, start, duration, pitch, 1.0, TOWER_PARTIALS, attack=0.008, release=0.17)
    return samples


def radio_buzzer():
    samples = [0.0] * round(4.12 * SAMPLE_RATE)
    pitch = 440
    mains = 60 / pitch
    partials = (
        (1.0, 0.74, 0.48), (1.0 - mains, 0.19, 0.48), (1.0 + mains, 0.19, 0.48),
        (2.0, 0.23, 0.33), (3.0, 0.29, 0.42), (4.0, 0.09, 0.29), (5.0, 0.10, 0.36),
    )
    for burst in (0.04, 1.36, 2.68):
        for onset in (0.0, 0.345, 0.690):
            mix_note(samples, burst + onset, 0.247, pitch, 1.0, partials,
                     attack=0.017, release=0.029)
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
        ("classic-bell.wav", classic_bell, 0.62),
        ("westminster.wav", westminster, 0.64),
        ("radio-buzzer.wav", radio_buzzer, 0.43),
    ):
        write_wav(args.output_dir / filename, synthesize(), peak)


if __name__ == "__main__":
    main()
