import { describe, expect, it, vi } from 'vitest';
import {
  CHORO_CLIP_SECONDS,
  CHORO_BANK_SECONDS,
  ChoroSequence,
  chooseChoroSeed,
  repertoire,
} from '../audio/choroSequence';
import { ChoroPlayer, readChoroBank } from '../audio/ChoroPlayer';

describe('banco de áudio', () => {
  it.each([0, 1_523])('alinha os trechos com %i amostras de atraso na decodificação', (delay) => {
    const sampleRate = 44_100;
    const samples = new Float32Array(sampleRate * 0.2);
    samples[sampleRate * 0.1 + delay] = 0.7;
    const bankOffset = 0.25 + delay / sampleRate;
    const buffer = {
      duration: bankOffset + CHORO_BANK_SECONDS,
      sampleRate,
      getChannelData: () => samples,
    } as unknown as AudioBuffer;

    expect(readChoroBank(buffer).offset).toBeCloseTo(bankOffset, 5);
  });

  it('rejeita um áudio sem a marca de sincronismo', () => {
    const buffer = {
      duration: CHORO_BANK_SECONDS + 0.25,
      sampleRate: 32_000,
      getChannelData: () => new Float32Array(8_000),
    } as unknown as AudioBuffer;

    expect(() => readChoroBank(buffer)).toThrow('Banco de choro desalinhado');
  });
});

describe('sequência da trilha', () => {
  it('reproduz as formas do choro a partir da semente', () => {
    const first = new ChoroSequence(23);
    const replay = new ChoroSequence(23);
    const forms = new Set<string>();
    for (let cycle = 0; cycle < 30; cycle++) {
      const arrangement = first.next();
      expect(arrangement).toEqual(replay.next());
      const { form, segments } = arrangement;
      const middle = segments.slice(3, -1).map(({ role }) => role);
      expect(segments.slice(0, 3).map(({ role }) => role)).toEqual(['theme', 'question', 'answer']);
      expect(segments[segments.length - 1].role).toBe('ending');
      if (form === 'direta') expect(middle).toEqual([]);
      if (form === 'resposta dupla') expect(middle).toEqual(['question', 'answer']);
      if (form === 'reprise') {
        expect(middle).toEqual(['theme']);
        expect(segments[3].melody).toBe(segments[0].melody);
        expect(segments[3].backing).not.toBe(segments[0].backing);
      }
      forms.add(form);
    }
    expect(forms.size).toBe(3);
  });

  it('varia frases e acompanhamento e conserva o encaixe de cada posição', () => {
    const sequence = new ChoroSequence(0);
    let previous = sequence.next().segments;
    const melodies = new Set(previous.map(({ melody }) => melody));
    const accompaniments = new Set(previous.map(({ backing }) => backing));

    for (let cycle = 0; cycle < 50; cycle++) {
      const { segments } = sequence.next();
      expect(segments[0].melody).not.toBe(previous[0].melody);
      expect(segments[1].melody).not.toBe(previous[1].melody);
      expect(segments[2].melody).not.toBe(previous[2].melody);
      for (const { melody, backing } of segments) {
        melodies.add(melody);
        accompaniments.add(backing);
      }
      previous = segments;
    }

    expect(melodies.size).toBe(10);
    expect(accompaniments.size).toBe(8);
  });

  it('evita a abertura anterior sem mudar o resultado ao reproduzir a semente', () => {
    const previousTheme = new ChoroSequence(9).next().segments[0].melody;
    const seed = chooseChoroSeed(9, previousTheme);
    const opening = new ChoroSequence(seed).next().segments[0].melody;
    expect(opening).not.toBe(previousTheme);
    expect(new ChoroSequence(seed).next().segments[0].melody).toBe(opening);
  });

  it('troca de música em rodízio, depois que o banco histórico fica pronto', () => {
    const sequence = new ChoroSequence(52);
    const replay = new ChoroSequence(52);
    for (let i = 0; i < 2; i++) {
      const arrangement = sequence.next(false);
      expect(arrangement).toEqual(replay.next(false));
      expect(arrangement.song).toBe('choro');
    }
    const historical = Array.from({ length: repertoire.length }, () => sequence.next(true));
    expect(historical).toEqual(Array.from({ length: repertoire.length }, () => replay.next(true)));
    expect(new Set(historical.map(({ song }) => song))).toEqual(new Set(repertoire.map(({ id }) => id)));

    const roundLength = repertoire.length + 1;
    let previous = historical[historical.length - 1].song;
    for (let round = 0; round < 10; round++) {
      const cycle = Array.from({ length: roundLength }, () => sequence.next(true).song);
      expect(cycle[0]).not.toBe(previous);
      expect(new Set(cycle).size).toBe(roundLength);
      previous = cycle[cycle.length - 1];
    }
  });

  it.each(repertoire.map(({ id }, index) => [id, index] as const))(
    'apresenta %s com abertura, reprise e interlúdio em posições válidas',
    (song, index) => {
      const sequence = new ChoroSequence(73, song);
      const firstClip = index * 5;
      const forms = new Set<string>();
      expect(sequence.next(false).song).toBe('choro');
      for (let i = 0; i < 50; i++) {
        const cycle = sequence.next(true);
        expect(cycle.song).toBe(song);
        expect(cycle.segments[cycle.segments.length - 1].role).toBe('ending');
        expect(cycle.segments.every((segment) =>
          segment.backing === undefined && segment.melody >= firstClip && segment.melody < firstClip + 5,
        )).toBe(true);
        forms.add(cycle.form);
      }
      expect(forms).toEqual(new Set(['direta', 'introdução', 'reprise', 'interlúdio']));
    },
  );
});

type FakeSource = {
  buffer: AudioBuffer | null;
  onended: (() => void) | null;
  connect: ReturnType<typeof vi.fn>;
  disconnect: ReturnType<typeof vi.fn>;
  start: ReturnType<typeof vi.fn>;
  stop: ReturnType<typeof vi.fn>;
};

const createPlayback = (cycles?: Array<ReturnType<ChoroSequence['next']>>) => {
  const sources: FakeSource[] = [];
  const context = {
    currentTime: 1,
    createBufferSource: () => {
      const source: FakeSource = {
        buffer: null,
        onended: null,
        connect: vi.fn(),
        disconnect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
      };
      sources.push(source);
      return source;
    },
  };
  const original = { buffer: {} as AudioBuffer, offset: 0.285 };
  const historical = { buffer: {} as AudioBuffer, offset: 0.25 };
  const sequence = new ChoroSequence(23);
  const player = new ChoroPlayer(
    context as unknown as AudioContext,
    {} as GainNode,
    () => {
      const cycle = cycles?.shift() ?? sequence.next();
      return { bank: cycle.song === 'choro' ? original : historical, song: cycle.song, segments: cycle.segments };
    },
  );
  return { sources, context, player, original, historical };
};

describe('reprodução da trilha', () => {
  it('agenda melodia e base juntas e já deixa a próxima frase no relógio de áudio', () => {
    const { sources, context, player } = createPlayback();
    player.resume();
    player.resume();
    expect(sources).toHaveLength(4);

    const [start, offset, duration] = sources[0].start.mock.calls[0];
    const [nextStart] = sources[2].start.mock.calls[0];
    expect(duration).toBe(CHORO_CLIP_SECONDS);
    expect(offset).toBeCloseTo(CHORO_CLIP_SECONDS + 0.285, 5);
    expect(sources[1].start.mock.calls[0][0]).toBe(start);
    expect(nextStart).toBe(start + duration);
    expect(sources[3].start.mock.calls[0][0]).toBe(nextStart);

    context.currentTime = nextStart + 0.12;
    sources[1].onended?.();
    expect(sources[4].start.mock.calls[0][0]).toBe(nextStart + duration);
  });

  it('retoma no mesmo ponto, descarta os nós pausados e ignora eventos antigos', () => {
    const { sources, context, player } = createPlayback();
    player.resume();
    const [start, offset] = sources[0].start.mock.calls[0];
    const queuedOffset = sources[2].start.mock.calls[0][1];
    const staleCallback = sources[1].onended;

    context.currentTime = start + 2;
    player.pause();
    expect(sources.every((source) => source.stop.mock.calls.length === 1)).toBe(true);

    context.currentTime += 20;
    player.resume();
    expect(sources[4].start.mock.calls[0][1]).toBeCloseTo(offset + 2);
    expect(sources[4].start.mock.calls[0][2]).toBeCloseTo(CHORO_CLIP_SECONDS - 2);
    expect(sources[6].start.mock.calls[0][1]).toBe(queuedOffset);

    staleCallback?.();
    expect(sources).toHaveLength(8);
  });

  it('retoma a segunda frase se o fim da primeira ainda estiver esperando pelo JS', () => {
    const { sources, context, player } = createPlayback();
    player.resume();
    const [nextStart, nextOffset] = sources[2].start.mock.calls[0];

    context.currentTime = nextStart + 1;
    player.pause();
    player.resume();

    expect(sources[4].start.mock.calls[0][1]).toBeCloseTo(nextOffset + 1);
  });

  it('navega na roda sem perder a próxima faixa já agendada ou desfazer a pausa', () => {
    const { player, sources } = createPlayback([
      { song: 'choro', form: 'direta', segments: [{ role: 'ending', melody: 9, backing: 17 }] },
      new ChoroSequence(5, 'atraente').next(true),
      new ChoroSequence(5, 'odeon').next(true),
    ]);
    player.resume();
    player.navigate(1);
    expect(player.getCurrentSong()).toBe('atraente');
    player.pause();
    const count = sources.length;
    player.navigate(-1);
    expect(player.getCurrentSong()).toBe('choro');
    player.navigate(1);
    expect(player.getCurrentSong()).toBe('atraente');
    expect(sources).toHaveLength(count);
    player.resume();
    player.navigate(1);
    expect(player.getCurrentSong()).toBe('odeon');
    player.navigate(-1);
    expect(player.getCurrentSong()).toBe('atraente');
  });

  it('emenda o fecho de um banco a outra música e retoma cada trecho no seu banco', () => {
    const { context, sources, player, original, historical } = createPlayback([
      { song: 'choro', form: 'direta', segments: [{ role: 'ending', melody: 9, backing: 17 }] },
      { song: 'odeon', form: 'direta', segments: [
        { role: 'theme', melody: 5 },
        { role: 'ending', melody: 6 },
      ] },
    ]);
    player.resume();
    expect(sources.map((source) => source.buffer)).toEqual([
      original.buffer, original.buffer, historical.buffer,
    ]);
    const [when, offset] = sources[2].start.mock.calls[0];
    expect(when).toBeCloseTo(sources[0].start.mock.calls[0][0] + CHORO_CLIP_SECONDS);
    expect(offset).toBe(5 * CHORO_CLIP_SECONDS + historical.offset);
    expect(player.getCurrentSong()).toBe('choro');
    context.currentTime = when + 1;
    expect(player.getCurrentSong()).toBe('odeon');
    player.pause();
    expect(player.getCurrentSong()).toBe('odeon');
    player.resume();
    expect(sources[3].buffer).toBe(historical.buffer);
    expect(sources[3].start.mock.calls[0][1]).toBeCloseTo(offset + 1);
  });
});
