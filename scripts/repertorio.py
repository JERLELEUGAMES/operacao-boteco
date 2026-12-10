"""Temas históricos para os arranjos do Operação Boteco.

Cada arranjo usa duas frases de oito compassos e um interlúdio. As
transcrições conservam os motivos das partituras e adaptam as cadências
para trocar de forma ou de música. Fontes em public/audio/CREDITOS.md.
"""

from dataclasses import dataclass


@dataclass(frozen=True)
class Peca:
    ritmo: str
    instrumentos: tuple[str, str]
    harmonia: tuple[str, str, str]
    melodia: tuple[str, str, str]
    transposicao: int = 0
    ganho: float = 1.0


# Mesma ordem que repertoire em src/audio/choroSequence.ts.
PECAS = (
    # Brejeiro, Ernesto Nazareth. Compassos 5–20 da edição Fontes & Cia.
    Peca("tango", ("piano", "bandolim"), (
        "A E7 A E7 A E7 A E7",
        "C#7 F#m B7 E7 A Bm E7 A",
        "A E7 A E7 D A Bm E7",
    ), (
        """
        -2 A42 F#42 F#42 / G#43 G#41 E43 E41 /
        F#42 F#42 C#42 C#42 / E43 E41 -2 E42 /
        -2 A42 F#42 F#42 / G#43 G#41 E43 E41 /
        F#42 F#42 C#42 C#42 / E43 E41 -2 E42
        """,
        """
        -2 C#52 G#42 G#42 / B41 A42 G#41 F#41 F42 F#41 /
        -2 B42 F#42 F#42 / A41 G#42 F#41 E41 Eb42 E41 /
        -2 A42 -1 G#42 F#41 / E41 D42 C#42 Bb41 F#41 B41 /
        E43 E42 B32 C#41 / A41 C#52 E51 A54
        """,
        """
        E51 -1 C#52 A42 C#52 / B41 -1 D52 G#42 E42 /
        -2 A42 C#52 E52 / D51 B41 G#42 -1 F#41 E42 /
        F#51 E51 D52 A42 C#52 / E51 C#51 A42 E42 A42 /
        B41 D51 F#52 A52 F#52 / G#51 F#51 E52 D52 B42
        """,
    ), ganho=1.10),
    # Odeon, Ernesto Nazareth. A primeira seção, com o canto no baixo
    # transportado para o instrumento melódico. A digitação em ré menor
    # é transposta um semitom abaixo para o dó sustenido menor do original.
    Peca("tango", ("piano", "flauta"), (
        "Dm:A7 Dm:D7 Gm:D7 Gm Gm Em7b5:Bb7 A7 Dm",
        "Dm:A7 Dm:D7 Gm:D7 Gm:Bbm A7 Dm:Gm Dm:A7 Dm",
        "F C7 F C7 Gm Dm Em7b5 A7",
    ), (
        """
        F43 F41 E43 E41 / D43 D41 C43 C41 /
        Bb33 Bb31 A33 A31 / G33 Bb31 D41 G41 Bb41 D51 /
        G53 G51 F53 F51 / E53 E51 D53 D51 /
        C#54 -1 A41 F51 C#51 / E51 D51 F51 D51 A41 A41 Ab41 G41
        """,
        """
        F43 F41 E43 E41 / D43 D41 C43 C41 /
        Bb33 Bb31 A33 A31 / G33 G31 F33 F31 /
        -1 Bb42 A41 -1 F52 E51 / -1 E52 D51 -1 C52 Bb41 /
        -1 Bb42 A41 -1 F42 E41 / D42 F42 D44
        """,
        """
        A41 F51 E52 C52 A42 / Bb41 E51 G52 E52 C52 /
        A41 C51 F52 G51 A51 F52 / E51 C51 G42 Bb42 E52 /
        D51 Bb41 G42 D52 F52 / E51 F51 D52 A42 F42 /
        G41 Bb41 D52 E52 D52 / C#51 A41 G42 E42 C#42
        """,
    ), transposicao=-1, ganho=1.10),
    # Gaúcho, Chiquinha Gonzaga. Canto e batuque da edição Cá e Lá.
    Peca("maxixe", ("flauta", "piano"), (
        "Dm A7 Dm A7 Dm A7 Dm A7",
        "A7 Gm A7 Dm A7 Gm A7 Dm",
        "Dm A7 Dm A7 Dm A7 Dm A7",
    ), (
        """
        -1 D52 E51 F51 G51 A51 Bb51 / A51 G#51 A51 C#61 E62 F62 /
        E61 D62 A51 C61 Bb62 E51 / A53 E51 A54 /
        -1 A41 A41 A41 -2 A42 / -1 G41 G41 G41 -2 A42 /
        -1 A41 A41 A41 -2 A42 / -1 G41 G41 G41 -2 A42
        """,
        """
        -1 D52 Eb51 D51 C#51 D51 A51 / G51 F#51 G51 Bb51 D62 D62 /
        -1 A52 Bb51 A51 G#51 A51 C#61 / E61 D61 A51 F51 D52 D52 /
        -1 D52 Eb51 D51 C#51 D51 A51 / G51 F#51 G51 Bb51 D62 D62 /
        -1 A52 Bb51 A51 G#51 A51 C#61 / D62 A52 D54
        """,
        """
        -1 A41 A41 A41 -2 A42 / -1 G41 G41 G41 -2 A42 /
        -1 A41 A41 A41 -2 A42 / -1 G41 G41 G41 -2 A42 /
        -1 F41 A41 D51 -2 A42 / -1 E41 G41 C#51 -2 A42 /
        -1 F41 A41 D51 -2 A42 / -1 E41 G41 C#51 -2 A42
        """,
    ), ganho=1.15),
    # Flor Amorosa, Joaquim Callado. Primeiro tema da edição de 1880.
    Peca("polca", ("flauta", "bandolim"), (
        "G7 C G7 C:C7 F:Fm C:A7 D7:G7 C",
        "G7 C G7 C:C7 F:Fm C:A7 D7:G7 C",
        "Am Dm E7 Am F C D7 G7",
    ), (
        """
        G41 B41 A41 Ab41 G41 B41 A41 Ab41 / G41 E52 G45 /
        G41 F52 G45 / G42 G53 G52 G51 /
        G52 F53 F52 F51 / F52 E53 E52 E51 /
        E52 D53 A42 B41 / D51 C51 G42 -1 B41 A41 Ab41
        """,
        """
        G41 B41 A41 Ab41 G41 B41 A41 Ab41 / G41 E52 G45 /
        G41 F52 G45 / G42 G53 G52 G51 /
        G52 F53 F52 F51 / F52 E53 E52 E51 /
        E52 D53 A42 B41 / C52 E52 G52 C52
        """,
        """
        E51 E51 D51 C#51 C51 C51 B41 Bb41 / A44 A41 F41 G41 A41 /
        B43 G#41 G#41 E41 B41 G#41 / A42 C52 E52 A52 /
        F51 C51 A42 F52 E52 / E51 C51 G42 E52 C52 /
        F#51 E51 D52 A42 C52 / B41 D51 F52 D52 B42
        """,
    ), ganho=1.11),
)
