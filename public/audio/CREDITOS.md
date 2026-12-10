# Repertório de Operação Boteco

`choro.mp3` contém a primeira composição instrumental original do jogo. Os quatro arranjos de `repertorio.mp3` usam melodias históricas de domínio público e acompanhamento, instrumentos sintetizados e interpretação produzidos para o jogo.

| Música | Compositor | Fonte da melodia |
| --- | --- | --- |
| Brejeiro | Ernesto Nazareth | [Primeira edição, Fontes & Cia., 1893, no acervo Ernesto Nazareth 150 Anos](https://ernestonazareth150anos.com.br/works/view/31) |
| Odeon | Ernesto Nazareth | [Primeira edição e manuscrito da Biblioteca Nacional, catalogados no acervo Ernesto Nazareth 150 Anos](https://ernestonazareth150anos.com.br/works/view/136) |
| Gaúcho (Corta-jaca) | Chiquinha Gonzaga | [Partitura histórica de Cá e Lá, acervo do Instituto Moreira Salles](https://ims.com.br/por-dentro-acervo/abre-alas-para-chiquinha/) |
| Flor Amorosa | Joaquim Callado | [Partitura da Revista Musical e de Bellas Artes, edição de dezembro de 1880, p. 6, Hemeroteca Digital Brasileira](https://hemeroteca-pdf.bn.gov.br/146633/per146633_1880_00038.pdf#page=6) |

O [MIDI de Brejeiro disponibilizado no site de Beatriz Kauffmann](https://www.beakauffmann.com/mpb_b/brejeiro.html) serviu para conferir alturas e ritmo contra a partitura. As notas da melodia estão em `scripts/repertorio.py`. Os arranjos foram sintetizados diretamente a partir dessa transcrição.

Para gerar os dois bancos, execute `python3 -B scripts/gerar-choro.py` com NumPy e FFmpeg disponíveis.
