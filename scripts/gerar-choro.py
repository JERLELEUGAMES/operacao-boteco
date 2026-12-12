"""Compõe o banco original do Operação Boteco. Requer Python 3, NumPy e FFmpeg.

Cada frase ocupa oito compassos de 2/4 a 128 BPM. As linhas são compassos,
e cada nota indica sua duração em semicolcheias. "-" indica uma pausa.
O banco contém melodia e acompanhamento separados, em mono.
"""

from pathlib import Path
import subprocess

import numpy as np
from instrumentos import Instrumentos, RATE
from repertorio import PECAS


TICK = RATE * 15 // 128
BAR = 8 * TICK
CLIP = 8 * BAR
RNG = np.random.default_rng(46)
INSTRUMENTOS = Instrumentos()

HARMONY = [
    ("C", "C6", "A7", "Dm", "D7", "G7", "C", "G7"),  # A
    ("C", "E7", "Am", "Am", "D7", "D7", "Dm", "G7"),  # B1
    ("C", "C7", "F", "Fm", "C", "A7", "Dm", "G7"),  # B2
    ("C", "E7", "Am", "D7", "Dm", "G7", "C", "C6"),  # C
]

# Fundamental, baixo alternado e voicing do cavaquinho.
CHORDS = {
    "C": ("C3", "G2", "G4 C5 E5"),
    "C6": ("C3", "A2", "A4 C5 E5"),
    "A7": ("A2", "E3", "G4 C#5 E5"),
    "Dm": ("D3", "A2", "F4 A4 D5"),
    "D7": ("D3", "A2", "F#4 A4 C5"),
    "G7": ("G2", "D3", "F4 B4 D5"),
    "E7": ("E3", "B2", "G#4 B4 D5"),
    "Am": ("A2", "E3", "A4 C5 E5"),
    "C7": ("C3", "Bb2", "G4 Bb4 E5"),
    "F": ("F2", "C3", "F4 A4 C5"),
    "Fm": ("F2", "C3", "F4 Ab4 C5"),
}

# Temas A, perguntas B1, respostas B2, fechamentos C, na ordem do banco.
MELODIES = [
    ("flauta", """
        -1 E51 G51 A51 G52 E52 / D51 E51 G51 C61 B51 A51 G52 /
        E51 G51 A51 C#61 E62 C#62 / D63 -1 A51 G51 F52 /
        F#51 A51 C61 E61 D62 A52 / B51 D61 G61 F61 E61 D61 B52 /
        C62 E51 G51 A51 G51 E52 / D52 B42 G43 -1
    """),
    ("bandolim", """
        G42 -1 C51 D51 E51 G52 / A51 G51 E51 D51 E52 C52 /
        -1 C#51 E51 G51 A51 G51 E52 / F51 A51 D62 C61 A51 F52 /
        A42 D51 E51 F#51 A51 C62 / B51 A51 G51 F51 D52 B42 /
        G42 C51 D51 E51 C51 G52 / F51 D51 B41 A41 G43 -1
    """),
    ("flauta", """
        -2 G51 E51 C51 D51 E52 / G#51 B51 D61 E61 D62 B52 /
        C62 B51 A51 G51 E51 A52 / -1 C61 E61 A62 G61 E62 /
        F#61 E61 D61 A51 F#51 A51 C62 / D62 -1 C61 A51 F#51 E52 /
        F51 A51 D61 C61 A51 G51 F52 / F51 D51 B41 D51 G53 -1
    """),
    ("bandolim", """
        C52 E51 G51 A51 G51 E52 / E52 -1 G#51 B51 D61 B52 /
        A51 C61 E61 D61 C61 B51 A52 / E52 A51 B51 C61 E61 A52 /
        A52 C61 D61 E61 F#61 D62 / C61 A51 F#51 E51 D52 -2 /
        F51 E51 D51 A41 D51 F51 A52 / G51 F51 D51 B41 G43 -1
    """),
    ("flauta", """
        -1 C61 G51 E51 D52 E52 / B42 D51 E51 G#51 E51 D52 /
        C51 E51 A51 C61 B51 A51 E52 / A53 -1 E51 G51 A52 /
        -2 C61 D61 F#61 E61 D62 / A51 B51 C61 D61 A52 F#52 /
        -1 F51 G51 A51 F51 D51 F52 / A51 G51 F51 D51 B43 -1
    """),
    ("bandolim", """
        C53 -1 E51 G51 A52 / Bb51 G51 E51 C51 E52 G52 /
        A51 C61 F62 E61 C61 A52 / Ab51 C61 F61 Eb61 C62 Ab52 /
        G52 E51 C51 D51 E51 G52 / A51 E51 C#51 E51 G51 A51 C#62 /
        D62 A51 F51 G51 A51 F52 / B41 D51 G51 F51 D53 -1
    """),
    ("flauta", """
        E52 G51 C61 B51 G51 E52 / -1 E51 G51 Bb51 C61 Bb51 G52 /
        A53 -1 G51 A51 C62 / F62 Eb61 C61 Ab51 F51 Ab52 /
        G51 E51 C51 D51 E51 G51 C62 / C#62 -1 A51 G51 E51 C#52 /
        D51 F51 A51 C61 A51 G51 F52 / G51 D51 F51 B41 G43 -1
    """),
    ("bandolim", """
        G52 -1 E51 C51 E51 G52 / E51 G51 Bb51 C61 E61 C61 Bb52 /
        A51 F51 C51 F51 A52 C62 / C61 Ab51 F51 Eb51 C51 F51 Ab52 /
        G51 C61 E61 D61 C62 G52 / G51 E51 C#51 A41 C#51 E51 G52 /
        F53 A51 D61 A51 F52 / F51 G51 D51 B41 D53 -1
    """),
    ("flauta", """
        C61 G51 E51 D51 C52 E52 / -1 E51 G#51 B51 E61 D61 B52 /
        C61 A51 E51 A51 C62 A52 / F#52 A51 C61 B51 A51 F#52 /
        F51 A51 D61 C61 A52 F52 / G51 F51 D51 B41 D51 G51 B52 /
        C63 G51 E51 C51 E52 / D51 C51 A41 G41 C53 -1
    """),
    ("bandolim", """
        -1 G51 E51 G51 C62 G52 / B51 G#51 E51 D51 E52 G#52 /
        A52 E51 C51 A41 C51 E52 / F#51 A51 D61 C61 A52 F#52 /
        D62 A51 C61 A51 F51 D52 / B41 D51 F51 A51 G51 F51 B42 /
        C51 E51 G51 C61 -1 G51 E52 / A41 C51 E51 G51 C53 -1
    """),
]


def midi(note):
    pitch_classes = {
        "C": 0, "C#": 1, "Db": 1, "D": 2, "D#": 3, "Eb": 3, "E": 4, "F": 5, "F#": 6,
        "G": 7, "G#": 8, "Ab": 8, "A": 9, "A#": 10, "Bb": 10, "B": 11,
    }
    return 12 * (int(note[-1]) + 1) + pitch_classes[note[:-1]]


def add(signal, start, note):
    end = min(start + len(note), len(signal))
    if start < end:
        signal[start:end] += note[:end - start]


def pandeiro(kind):
    return INSTRUMENTOS.pandeiro(kind, RNG.integers(2))


def strum(chord, voicing, transpose, take):
    root_length = 2 if len(chord) > 1 and chord[1] in "#b" else 1
    root = (midi(chord[:root_length] + "4") + transpose) % 12
    quality = chord[root_length:]
    if quality in ("dim", "m7b5"):
        # Os acordes com quinta diminuta usam as notas individuais do violão.
        sound = np.zeros(round(0.135 * RATE))
        for string, note in enumerate(voicing.split()):
            add(sound, string * 108, 0.46 * INSTRUMENTOS.note("violao", midi(note) + transpose, 0.11))
        return sound
    family = {"m": "menor", "7": "setima"}.get(quality, "maior")
    return INSTRUMENTOS.cavaquinho(family, root, 0.135, take)


def finish(signal):
    dry = signal.copy()
    for delay, gain in [(0.029, 0.12), (0.047, 0.08), (0.083, 0.039)]:
        frames = round(delay * RATE)
        signal[frames:] += gain * dry[:-frames]
    # Keep each slice independent, including delayed reflections at the boundary.
    length = round(0.015 * RATE)
    signal[-length:] *= np.linspace(1, 0, length)
    return signal


def melody(name, score, transpose=0):
    signal = np.zeros(CLIP)
    level = {"flauta": 0.29, "bandolim": 0.34, "piano": 0.36}[name]
    bars = score.split("/")
    assert len(bars) == 8
    for bar, notes in enumerate(bars):
        tick = 0
        for token in notes.split():
            note, beats = token[:-1], int(token[-1])
            if note != "-":
                duration = beats * TICK / RATE - 0.014
                accent = tick in (0, 4) and beats > 1
                volume = level * RNG.uniform(0.90, 1.04) * (1.08 if accent else 1.0)
                take = int(accent) if name == "piano" else RNG.integers(2)
                tone = INSTRUMENTOS.note(name, midi(note) + transpose, duration, take)
                add(signal, bar * BAR + tick * TICK, volume * tone)
            tick += beats
        assert tick == 8, notes
    return finish(signal)


def backing(harmony, variation):
    signal = np.zeros(CLIP)
    for bar, chord in enumerate(harmony):
        root, fifth, voicing = CHORDS[chord]
        next_chord = harmony[bar + 1] if bar + 1 < len(harmony) else "C"
        next_root = CHORDS[next_chord][0]
        measures = (
            [(0, root, 3), (3, fifth, 1), (4, root, 2), (6, fifth, 1)],
            [(0, root, 2), (2, fifth, 1), (4, fifth, 2), (6, next_root, 1)],
        )
        for tick, note, beats in measures[variation]:
            pulse = INSTRUMENTOS.note("violao", midi(note), beats * TICK / RATE + 0.04)
            add(signal, bar * BAR + tick * TICK, pulse * (0.22 if tick == 0 else 0.17))

        strums = (
            [(1, 0.083), (3, 0.070), (4, 0.050), (6, 0.083), (7, 0.032)],
            [(0, 0.054), (2, 0.066), (3, 0.042), (5, 0.081), (7, 0.049)],
        )
        for index, (tick, volume) in enumerate(strums[variation]):
            chord_sound = strum(chord, voicing, 0, bar + index + variation)
            add(signal, bar * BAR + tick * TICK, 1.45 * volume * chord_sound)

        for tick in range(8):
            kind = "grave" if tick in (0, 4) else "tapa" if tick == (6 - variation) else "platinela"
            volume = (0.066 if tick % 2 == 0 else 0.041) * RNG.uniform(0.8, 1.15)
            add(signal, bar * BAR + tick * TICK, volume * pandeiro(kind))
    return finish(signal)


CLASSIC_CHORDS = {
    **CHORDS,
    "A": ("A2", "E3", "A4 C#5 E5"),
    "B7": ("B2", "F#3", "A4 B4 Eb5"),
    "Bm": ("B2", "F#3", "F#4 B4 D5"),
    "C#7": ("C#3", "G#2", "G#4 B4 F5"),
    "C#dim": ("C#3", "G2", "G4 C#5 E5"),
    "D": ("D3", "A2", "A4 D5 F#5"),
    "Bb7": ("Bb2", "F3", "Ab4 Bb4 D5"),
    "Bb": ("Bb2", "F3", "Bb4 D5 F5"),
    "Bbm": ("Bb2", "F3", "F4 Bb4 Db5"),
    "Em": ("E3", "B2", "G4 B4 E5"),
    "Em7b5": ("E3", "Bb2", "G4 Bb4 D5"),
    "F7": ("F2", "C3", "A4 Eb5 F5"),
    "F#7": ("F#2", "C#3", "A#4 C#5 E5"),
    "F#m": ("F#2", "C#3", "A4 C#5 F#5"),
    "G": ("G2", "D3", "G4 B4 D5"),
    "Gm": ("G2", "D3", "G4 Bb4 D5"),
}

# Posições na grade de oito semicolcheias por compasso.
RHYTHMS = {
    "tango": ((0, 2, 3, 4, 6, 7), (1, 3, 5, 7), (1, 3, 4, 6)),
    "maxixe": ((0, 3, 4, 7), (1, 2, 3, 6), (1, 3, 5, 7)),
    "polca": ((0, 4), (2, 6), (2, 3, 6, 7)),
    "polca-nazareth": ((0, 4, 6), (0, 2, 3, 4, 6), (0, 2, 4, 5, 7)),
}


def classic_backing(score, rhythm, variation, transpose):
    signal = np.zeros(CLIP)
    bass_ticks, strums, syncopated_strums = RHYTHMS[rhythm]
    bars = score.split()
    assert len(bars) == 8
    for bar, harmony in enumerate(bars):
        first, _, second = harmony.partition(":")
        names = [first, second or first]
        chords = [CLASSIC_CHORDS[name] for name in names]
        for tick in bass_ticks:
            root, fifth, _ = chords[tick // 4]
            note = root if tick % 4 == 0 else fifth
            duration = 0.24 if tick % 4 == 0 else 0.11
            pluck = INSTRUMENTOS.note("violao", midi(note) + transpose, duration)
            add(signal, bar * BAR + tick * TICK, 0.20 * pluck)

        for index, tick in enumerate(syncopated_strums if variation else strums):
            _, _, voicing = chords[tick // 4]
            chord_sound = strum(names[tick // 4], voicing, transpose, bar + index + variation)
            add(signal, bar * BAR + tick * TICK, 0.10 * chord_sound)

        for tick in range(8):
            kind = "grave" if tick in (0, 4) else "tapa" if tick == (6 - variation) else "platinela"
            level = 0.073 if rhythm == "maxixe" else 0.055
            add(signal, bar * BAR + tick * TICK, level * RNG.uniform(0.76, 1.15) * pandeiro(kind))
    return finish(signal)


def export_bank(name, clips, gain):
    # Marcador fora dos trechos para compensar o atraso preservado por alguns decodificadores.
    header_time = np.arange(RATE // 4) / RATE
    header = 0.7 * np.exp(-0.5 * ((header_time - 0.1) / 0.0018) ** 2)
    # Uniform gain preserves the balance of the two layers across all arrangements.
    signal = np.concatenate([header, *clips]) * gain
    destination = Path(__file__).resolve().parents[1] / "public/audio" / name
    subprocess.run(
        [
            "ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(RATE), "-ac", "1",
            "-i", "pipe:0", "-c:a", "libmp3lame", "-b:a", "64k", str(destination),
        ],
        input=signal.astype("<f4").tobytes(),
        check=True,
    )


def main():
    melodies = [melody(name, score) for name, score in MELODIES]
    accompaniments = [backing(harmony, variation) for variation in range(2) for harmony in HARMONY]
    export_bank("choro.mp3", melodies + accompaniments, 1.18)
    classics = []
    for piece in PECAS:
        for variation, name in enumerate(piece.instrumentos):
            for phrase in (0, 1):
                lead = melody(name, piece.melodia[phrase], piece.transposicao)
                base = classic_backing(piece.harmonia[phrase], piece.ritmo, variation, piece.transposicao)
                classics.append((lead + base) * piece.ganho)
        lead = melody("bandolim", piece.melodia[2], piece.transposicao)
        base = classic_backing(piece.harmonia[2], piece.ritmo, 1, piece.transposicao)
        classics.append((lead + base) * piece.ganho)
    export_bank("repertorio.mp3", classics, 1.10)


if __name__ == "__main__":
    main()
