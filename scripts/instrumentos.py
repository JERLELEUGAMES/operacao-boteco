"""Toca as amostras acústicas editadas para o repertório do Operação Boteco."""

from pathlib import Path

import numpy as np


RATE = 32_000


class Instrumentos:
    def __init__(self):
        self.samples = {}
        path = Path(__file__).with_name("amostras-boteco.npz")
        with np.load(path, allow_pickle=False) as archive:
            for key in sorted(archive.files):
                name, pitch, _ = key.rsplit("_", 2)
                notes = self.samples.setdefault(name, {})
                notes.setdefault(int(pitch), []).append(archive[key].astype(np.float32) / 32768)

    def resample(self, source, semitones, duration):
        speed = 2 ** (semitones / 12)
        length = min(round(duration * RATE), int(len(source) / speed))
        positions = np.arange(length) * speed
        audio = np.interp(positions, np.arange(len(source)), source)
        release = min(round(0.023 * RATE), length // 3)
        if release:
            audio[-release:] *= np.linspace(1, 0, release)
        return audio

    def note(self, name, pitch, duration, take=0):
        if name == "flauta" and duration < 0.17:
            name = "flauta_curta"
        notes = self.samples[name]
        anchor = min(notes, key=lambda available: (abs(available - pitch), available))
        variants = notes[anchor]
        return self.resample(variants[take % len(variants)], pitch - anchor, duration)

    def cavaquinho(self, family, pitch_class, duration, take):
        def distance(anchor):
            return (pitch_class - anchor + 6) % 12 - 6

        chords = self.samples[f"cavaquinho_{family}"]
        anchor = min(chords, key=lambda note: (abs(distance(note)), note))
        variants = chords[anchor]
        return self.resample(variants[take % len(variants)], distance(anchor), duration)

    def pandeiro(self, articulation, take):
        variants = self.samples[f"pandeiro_{articulation}"][0]
        return variants[take % len(variants)]
