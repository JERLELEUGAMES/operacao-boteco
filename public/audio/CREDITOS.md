# Repertório de Operação Boteco

`choro.mp3` contém a primeira composição instrumental original do jogo. Os sete arranjos de `repertorio.mp3` usam melodias históricas de domínio público. A interpretação e os acompanhamentos foram montados para o jogo com amostras de instrumentos gravados.

| Música | Compositor | Fonte da melodia |
| --- | --- | --- |
| Brejeiro | Ernesto Nazareth | [Primeira edição, Fontes & Cia., 1893, no acervo Ernesto Nazareth 150 Anos](https://ernestonazareth150anos.com.br/works/view/31) |
| Odeon | Ernesto Nazareth | [Primeira edição e manuscrito da Biblioteca Nacional, catalogados no acervo Ernesto Nazareth 150 Anos](https://ernestonazareth150anos.com.br/works/view/136) |
| Gaúcho (Corta-jaca) | Chiquinha Gonzaga | [Partitura histórica de Cá e Lá, acervo do Instituto Moreira Salles](https://ims.com.br/por-dentro-acervo/abre-alas-para-chiquinha/) |
| Flor Amorosa | Joaquim Callado | [Partitura da Revista Musical e de Bellas Artes, edição de dezembro de 1880, p. 6, Hemeroteca Digital Brasileira](https://hemeroteca-pdf.bn.gov.br/146633/per146633_1880_00038.pdf#page=6) |
| Atraente | Chiquinha Gonzaga | [Edição para piano da Lyra de Apollo, coleção Flores Brasileiras, Casa do Choro](https://acervo.casadochoro.com.br/files/uploads/scores/score_3625.pdf#page=2) |
| Querida por todos | Joaquim Callado | [Edição para piano de Arthur Napoleão, chapa 1665, Casa do Choro](https://acervo.casadochoro.com.br/files/uploads/scores/score_1098.pdf) |
| Apanhei-te, cavaquinho | Ernesto Nazareth | [Primeira edição, Casa Mozart, 1914, no acervo Ernesto Nazareth 150 Anos](https://ernestonazareth150anos.com.br/files/uploads/work_elements/work_20/apanhei_te_cavaquinho.pdf) |

O [MIDI de Brejeiro disponibilizado no site de Beatriz Kauffmann](https://www.beakauffmann.com/mpb_b/brejeiro.html) serviu para conferir alturas e ritmo contra a partitura. As notas da melodia estão em `scripts/repertorio.py`.

As transcrições de Atraente, Querida por todos e Apanhei-te, cavaquinho usam trechos das edições históricas. As melodias desses três arranjos também estão em arquivos MIDI de estudo em `scripts/midi/`, gerados a partir das nossas transcrições. Os arranjos adaptam a oitava e algumas cadências para que os temas e os interlúdios encaixem nos ciclos de oito compassos do jogo.

## Gravações dos instrumentos

| Instrumento | Gravação | Licença |
| --- | --- | --- |
| Piano | Steinway B, [Versilian Community Sample Library](https://github.com/sgossner/VCSL/tree/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e). Amostras próximas do microfone, em duas dinâmicas, sem pedal. | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| Flauta | Flauta solo, [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE/tree/440300901dfe9275fd84e0b7763af1f8443ae62e). Notas sustentadas e ataques curtos. | CC0 1.0 |
| Violão | *Spanish Classical Guitar*, gravações de Roberto Gordo Saez para o [FreePats](https://freepats.zenvoid.org/Guitar/acoustic-guitar.html). | CC0 1.0 |
| Bandolim | StephanDo, [MandolinenDemo](https://commons.wikimedia.org/wiki/File:MandolinenDemo.ogg). Notas individuais recortadas e filtradas para reduzir o acompanhamento da gravação. | CC0 1.0 |
| Cavaquinho | leinad123, [cavaquinho.wav](https://freesound.org/people/leinad123/sounds/394378/). Batidas de acordes maiores, menores e de sétima recortadas e transpostas. | CC0 1.0 |
| Pandeiro | CWBudde. Graves [Pd2 Bass](https://freesound.org/people/CWBudde/sounds/31334/) e [Pd3 Bass](https://freesound.org/people/CWBudde/sounds/31337/), tapas [Pd2 Slap](https://freesound.org/people/CWBudde/sounds/31335/) e [Pd3 Slap](https://freesound.org/people/CWBudde/sounds/31338/), toques leves [Pd2 Tap](https://freesound.org/people/CWBudde/sounds/31336/) e [Pd3 Tap](https://freesound.org/people/CWBudde/sounds/31339/). | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |

As amostras em `scripts/amostras-boteco.npz` foram recortadas, normalizadas e convertidas para mono a 32 kHz. O render alterna ataques, ajusta a duração e transpõe as amostras para os arranjos.

Para gerar os dois bancos, execute `python3 -B scripts/gerar-choro.py` com NumPy e FFmpeg disponíveis.
